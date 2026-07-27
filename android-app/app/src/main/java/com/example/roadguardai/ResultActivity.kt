package com.example.roadguardai

import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import java.net.URL
import java.util.concurrent.Executors

class ResultActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_result)

        val resultImage = findViewById<ImageView>(R.id.resultImage)
        val txtPrediction = findViewById<TextView>(R.id.txtPrediction)
        val txtConfidence = findViewById<TextView>(R.id.txtConfidence)

        val imageUri = intent.getStringExtra("imageUri")
        val prediction = intent.getStringExtra("prediction")
        val confidence = intent.getDoubleExtra("confidence", 0.0)

        txtPrediction.text = "Prediction: $prediction"
        txtConfidence.text = "Confidence: %.2f%%".format(confidence)

        if (imageUri != null && imageUri.isNotEmpty()) {
            if (imageUri.startsWith("http")) {
                // Async load remote web/Cloudinary URL
                loadRemoteImage(imageUri, resultImage)
            } else {
                // Load local captured camera URI
                resultImage.setImageURI(Uri.parse(imageUri))
            }
        } else {
            Toast.makeText(this, "No image path provided", Toast.LENGTH_SHORT).show()
        }

        val btnHome = findViewById<android.view.View>(R.id.btnHome)
        btnHome.setOnClickListener {
            finish()
        }
    }

    private fun loadRemoteImage(url: String, imageView: ImageView) {
        // Rewrite cleartext http to secure https to bypass potential blocks
        val secureUrl = if (url.startsWith("http://")) {
            url.replace("http://", "https://")
        } else {
            url
        }

        val executor = Executors.newSingleThreadExecutor()
        val handler = Handler(Looper.getMainLooper())
        
        Toast.makeText(this, "Loading image...", Toast.LENGTH_SHORT).show()

        executor.execute {
            try {
                val conn = URL(secureUrl).openConnection() as java.net.HttpURLConnection
                conn.doInput = true
                conn.connectTimeout = 12000
                conn.readTimeout = 12000
                conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")
                conn.connect()

                val responseCode = conn.responseCode
                if (responseCode == java.net.HttpURLConnection.HTTP_OK) {
                    val inputStream = conn.inputStream
                    val bitmap = BitmapFactory.decodeStream(inputStream)
                    handler.post {
                        if (bitmap != null) {
                            imageView.setImageBitmap(bitmap)
                        } else {
                            Toast.makeText(this@ResultActivity, "Failed to parse image bitmap", Toast.LENGTH_SHORT).show()
                        }
                    }
                } else {
                    handler.post {
                        Toast.makeText(this@ResultActivity, "Image server error: $responseCode", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (e: Exception) {
                e.printStackTrace()
                handler.post {
                    Toast.makeText(this@ResultActivity, "Error loading image: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }
}