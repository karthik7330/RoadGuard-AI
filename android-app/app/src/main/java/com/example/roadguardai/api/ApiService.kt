package com.example.roadguardai.api

import okhttp3.MultipartBody
import retrofit2.Call
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part

data class PredictionResponse(
    val prediction: String,
    val confidence: Double
)

interface ApiService {

    @Multipart
    @POST("/predict")
    fun uploadImage(
        @Part file: MultipartBody.Part
    ): Call<PredictionResponse>
}