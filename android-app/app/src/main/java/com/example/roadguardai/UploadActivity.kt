package com.example.roadguardai

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.location.Location
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.widget.Button
import android.widget.ImageView
import android.widget.Toast

import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat

import com.example.roadguardai.api.PredictionResponse
import com.example.roadguardai.api.RetrofitClient
import com.example.roadguardai.utils.FileUtils

import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationServices

import com.google.firebase.firestore.FirebaseFirestore

import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody

import retrofit2.Call
import retrofit2.Callback
import retrofit2.Response

import java.io.File
import java.io.FileOutputStream


class UploadActivity : AppCompatActivity() {

    private lateinit var imagePreview: ImageView

    private lateinit var btnCamera: Button
    private lateinit var btnPredict: Button

    private var selectedImageUri: Uri? = null

    private val db =
        FirebaseFirestore.getInstance()

    private lateinit var fusedLocationClient:
            FusedLocationProviderClient


    companion object {

        private const val CAMERA_REQUEST_CODE = 200

        private const val LOCATION_PERMISSION_REQUEST_CODE = 1
    }


    override fun onCreate(savedInstanceState: Bundle?) {

        super.onCreate(savedInstanceState)

        setContentView(R.layout.activity_upload)


        // Initialize location service

        fusedLocationClient =
            LocationServices
                .getFusedLocationProviderClient(this)


        // UI elements

        imagePreview =
            findViewById(R.id.imagePreview)

        btnCamera =
            findViewById(R.id.btnCamera)

        btnPredict =
            findViewById(R.id.btnPredict)


        // Camera Button

        btnCamera.setOnClickListener {

            openCamera()
        }


        // Detect Pothole Button

        btnPredict.setOnClickListener {

            if (selectedImageUri == null) {

                Toast.makeText(
                    this,
                    "Please capture an image first",
                    Toast.LENGTH_SHORT
                ).show()

                return@setOnClickListener
            }

            predictImage()
        }
    }


    // ------------------------------------------------
    // OPEN CAMERA
    // ------------------------------------------------

    private fun openCamera() {

        val cameraIntent =
            Intent(MediaStore.ACTION_IMAGE_CAPTURE)

        if (
            cameraIntent.resolveActivity(
                packageManager
            ) != null
        ) {

            startActivityForResult(
                cameraIntent,
                CAMERA_REQUEST_CODE
            )

        } else {

            Toast.makeText(
                this,
                "Camera application not available",
                Toast.LENGTH_SHORT
            ).show()
        }
    }


    // ------------------------------------------------
    // HANDLE CAMERA RESULT
    // ------------------------------------------------

    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {

        super.onActivityResult(
            requestCode,
            resultCode,
            data
        )


        if (
            requestCode == CAMERA_REQUEST_CODE &&
            resultCode == Activity.RESULT_OK &&
            data != null
        ) {

            val photo =
                data.extras?.get("data") as? Bitmap


            if (photo != null) {

                imagePreview.setImageBitmap(photo)
                imagePreview.imageTintList = null
                imagePreview.setPadding(0, 0, 0, 0)

                selectedImageUri =
                    bitmapToUri(photo)


                Toast.makeText(
                    this,
                    "Camera image captured",
                    Toast.LENGTH_SHORT
                ).show()

            } else {

                Toast.makeText(
                    this,
                    "Unable to capture image",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
    }


    // ------------------------------------------------
    // AI PREDICTION
    // ------------------------------------------------

    private fun predictImage() {

        val imageUri =
            selectedImageUri ?: return


        btnPredict.isEnabled = false


        Toast.makeText(
            this,
            "Detecting pothole...",
            Toast.LENGTH_SHORT
        ).show()


        val file = FileUtils.uriToFile(
            this,
            imageUri
        )


        val requestFile =
            file.asRequestBody(
                "image/*".toMediaTypeOrNull()
            )


        val body =
            MultipartBody.Part.createFormData(
                "file",
                file.name,
                requestFile
            )


        RetrofitClient.api
            .uploadImage(body)
            .enqueue(

                object :
                    Callback<PredictionResponse> {


                    override fun onResponse(
                        call: Call<PredictionResponse>,
                        response: Response<PredictionResponse>
                    ) {

                        if (!response.isSuccessful) {

                            btnPredict.isEnabled = true

                            Toast.makeText(
                                this@UploadActivity,
                                "Prediction Failed: ${response.code()}",
                                Toast.LENGTH_LONG
                            ).show()

                            return
                        }


                        val result =
                            response.body()


                        if (result == null) {

                            btnPredict.isEnabled = true

                            Toast.makeText(
                                this@UploadActivity,
                                "Empty prediction response",
                                Toast.LENGTH_SHORT
                            ).show()

                            return
                        }


                        getLocationAndSaveReport(
                            result
                        )
                    }


                    override fun onFailure(
                        call: Call<PredictionResponse>,
                        t: Throwable
                    ) {

                        btnPredict.isEnabled = true

                        Toast.makeText(
                            this@UploadActivity,
                            "API Failed: ${t.message}",
                            Toast.LENGTH_LONG
                        ).show()
                    }
                }
            )
    }


    // ------------------------------------------------
    // GET LOCATION
    // ------------------------------------------------

    private fun getLocationAndSaveReport(
        result: PredictionResponse
    ) {

        if (
            ActivityCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) != PackageManager.PERMISSION_GRANTED
        ) {

            btnPredict.isEnabled = true

            ActivityCompat.requestPermissions(
                this,
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION
                ),
                LOCATION_PERMISSION_REQUEST_CODE
            )

            Toast.makeText(
                this,
                "Allow location permission, then detect again",
                Toast.LENGTH_LONG
            ).show()

            return
        }


        fusedLocationClient.lastLocation
            .addOnSuccessListener { location: Location? ->


                if (location == null) {

                    btnPredict.isEnabled = true

                    Toast.makeText(
                        this,
                        "Location unavailable. Turn on GPS and try again.",
                        Toast.LENGTH_LONG
                    ).show()

                    return@addOnSuccessListener
                }


                uploadImageToCloudinary(
                    result,
                    location
                )
            }


            .addOnFailureListener { error ->

                btnPredict.isEnabled = true

                Toast.makeText(
                    this,
                    "Location Error: ${error.message}",
                    Toast.LENGTH_LONG
                ).show()
            }
    }


    // ------------------------------------------------
    // CLOUDINARY UPLOAD
    // ------------------------------------------------

    private fun uploadImageToCloudinary(
        result: PredictionResponse,
        location: Location
    ) {

        val imageUri =
            selectedImageUri ?: return


        Toast.makeText(
            this,
            "Uploading image...",
            Toast.LENGTH_SHORT
        ).show()


        CloudinaryHelper.uploadImage(

            this,
            imageUri,


            onSuccess = { imageUrl ->


                runOnUiThread {

                    saveReportToFirestore(
                        result,
                        location,
                        imageUrl
                    )
                }
            },


            onFailure = { error ->


                runOnUiThread {

                    btnPredict.isEnabled = true


                    Toast.makeText(
                        this,
                        "Cloudinary Error: $error",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        )
    }


    // ------------------------------------------------
    // FIRESTORE SAVE
    // ------------------------------------------------

    private fun saveReportToFirestore(
        result: PredictionResponse,
        location: Location,
        imageUrl: String
    ) {

        val potholeReport =
            hashMapOf(

                "prediction" to
                        result.prediction,

                "confidence" to
                        result.confidence,

                "latitude" to
                        location.latitude,

                "longitude" to
                        location.longitude,

                "timestamp" to
                        System.currentTimeMillis(),

                "status" to
                        "Pending",

                "imageUrl" to
                        imageUrl
            )


        db.collection("reports")
            .add(potholeReport)


            .addOnSuccessListener {


                Toast.makeText(
                    this,
                    "Report saved successfully",
                    Toast.LENGTH_SHORT
                ).show()


                openResultScreen(
                    result
                )
            }


            .addOnFailureListener { error ->


                btnPredict.isEnabled = true


                Toast.makeText(
                    this,
                    "Firestore Error: ${error.message}",
                    Toast.LENGTH_LONG
                ).show()
            }
    }


    // ------------------------------------------------
    // OPEN RESULT SCREEN
    // ------------------------------------------------

    private fun openResultScreen(
        result: PredictionResponse
    ) {

        val intent =
            Intent(
                this,
                ResultActivity::class.java
            )


        intent.putExtra(
            "imageUri",
            selectedImageUri.toString()
        )


        intent.putExtra(
            "prediction",
            result.prediction
        )


        intent.putExtra(
            "confidence",
            result.confidence
        )


        startActivity(intent)

        btnPredict.isEnabled = true
    }


    // ------------------------------------------------
    // BITMAP TO URI
    // ------------------------------------------------

    private fun bitmapToUri(
        bitmap: Bitmap
    ): Uri {

        val file =
            File(
                cacheDir,
                "captured_${System.currentTimeMillis()}.jpg"
            )


        FileOutputStream(file).use {
                outputStream ->

            bitmap.compress(
                Bitmap.CompressFormat.JPEG,
                95,
                outputStream
            )
        }


        return Uri.fromFile(file)
    }
}