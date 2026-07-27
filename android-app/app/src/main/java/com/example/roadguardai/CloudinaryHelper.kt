package com.example.roadguardai

import android.content.Context
import android.net.Uri
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

object CloudinaryHelper {

    private const val CLOUD_NAME = "dknxijdhs"
    private const val UPLOAD_PRESET = "roadguard_upload"

    fun uploadImage(
        context: Context,
        imageUri: Uri,
        onSuccess: (String) -> Unit,
        onFailure: (String) -> Unit
    ) {

        try {

            val inputStream =
                context.contentResolver
                    .openInputStream(imageUri)

            val imageBytes =
                inputStream?.readBytes()

            if (imageBytes == null) {

                onFailure("Unable to read image")

                return
            }

            val requestBody =
                MultipartBody.Builder()
                    .setType(MultipartBody.FORM)

                    .addFormDataPart(
                        "file",
                        "image.jpg",
                        imageBytes.toRequestBody(
                            "image/*".toMediaTypeOrNull()
                        )
                    )

                    .addFormDataPart(
                        "upload_preset",
                        UPLOAD_PRESET
                    )

                    .build()

            val request =
                Request.Builder()
                    .url(
                        "https://api.cloudinary.com/v1_1/$CLOUD_NAME/image/upload"
                    )
                    .post(requestBody)
                    .build()

            OkHttpClient()
                .newCall(request)
                .enqueue(
                    object : okhttp3.Callback {

                        override fun onFailure(
                            call: okhttp3.Call,
                            e: java.io.IOException
                        ) {

                            onFailure(
                                e.message ?: "Upload Failed"
                            )
                        }

                        override fun onResponse(
                            call: okhttp3.Call,
                            response: okhttp3.Response
                        ) {

                            val responseBody =
                                response.body?.string()

                            if (responseBody == null) {

                                onFailure(
                                    "Empty response"
                                )

                                return
                            }

                            val json =
                                JSONObject(responseBody)

                            val imageUrl =
                                json.getString(
                                    "secure_url"
                                )

                            onSuccess(
                                imageUrl
                            )
                        }
                    }
                )

        } catch (e: Exception) {

            onFailure(
                e.message ?: "Upload Error"
            )
        }
    }
}