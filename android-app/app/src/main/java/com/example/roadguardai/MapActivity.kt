package com.example.roadguardai

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle

import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import com.google.android.gms.maps.model.BitmapDescriptorFactory
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationServices
import com.google.firebase.firestore.FirebaseFirestore
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.GoogleMap
import com.google.android.gms.maps.OnMapReadyCallback
import com.google.android.gms.maps.SupportMapFragment

import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.MarkerOptions

class MapActivity : AppCompatActivity(),
    OnMapReadyCallback {

    private lateinit var mMap: GoogleMap
    private val db =
        FirebaseFirestore.getInstance()
    private lateinit var fusedLocationClient:
            FusedLocationProviderClient

    override fun onCreate(savedInstanceState: Bundle?) {

        super.onCreate(savedInstanceState)

        setContentView(R.layout.activity_map)

        // Initialize Location Client
        fusedLocationClient =
            LocationServices
                .getFusedLocationProviderClient(this)

        // Load Map Fragment
        val mapFragment =
            supportFragmentManager
                .findFragmentById(R.id.map)
                    as SupportMapFragment

        mapFragment.getMapAsync(this)
    }

    override fun onMapReady(
        googleMap: GoogleMap
    ) {

        mMap = googleMap

        // Check Location Permission
        if (
            ActivityCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) != PackageManager.PERMISSION_GRANTED
        ) {

            ActivityCompat.requestPermissions(
                this,
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION
                ),
                1
            )

            return
        }

        // Enable My Location Layer
        mMap.isMyLocationEnabled = true

        // Get Current Location
        fusedLocationClient.lastLocation
            .addOnSuccessListener { location ->

                if (location != null) {

                    val currentLocation = LatLng(
                        location.latitude,
                        location.longitude
                    )

                    // Add Marker
                    mMap.addMarker(
                        MarkerOptions()
                            .position(currentLocation)
                            .title("Pothole Report Area")
                    )

                    // Move Camera
                    mMap.moveCamera(
                        CameraUpdateFactory.newLatLngZoom(
                            currentLocation,
                            17f
                        )
                    )
                    val prefs = getSharedPreferences("roadguard_prefs", MODE_PRIVATE)
                    val currentUserId = prefs.getString("user_id", "") ?: ""
                    val currentUserRole = prefs.getString("role", "public") ?: "public"

                    // Load Firebase Reports
                    db.collection("reports")
                        .get()
                        .addOnSuccessListener { documents ->

                            for (document in documents) {
                                val assignedId = document.getString("assignedCrewId")
                                
                                // Map filters: if crew, only show their assigned potholes
                                if (currentUserRole == "crew" && assignedId != currentUserId) {
                                    continue
                                }

                                val latitude =
                                    document.getDouble("latitude")

                                val longitude =
                                    document.getDouble("longitude")

                                val prediction =
                                    document.getString("prediction")
                                val confidence =
                                    document.getDouble("confidence")

                                val timestamp =
                                    document.getLong("timestamp")
                                if (
                                    latitude != null &&
                                    longitude != null
                                ) {

                                    val potholeLocation =
                                        LatLng(latitude, longitude)

                                    val markerColor = when {

                                        confidence != null &&
                                                confidence > 80 -> {

                                            BitmapDescriptorFactory.HUE_RED
                                        }

                                        confidence != null &&
                                                confidence > 50 -> {

                                            BitmapDescriptorFactory.HUE_YELLOW
                                        }

                                        else -> {

                                            BitmapDescriptorFactory.HUE_GREEN
                                        }
                                    }

                                    mMap.addMarker(

                                        MarkerOptions()

                                            .position(potholeLocation)

                                            .title(prediction)

                                            .snippet(
                                                "Confidence: ${
                                                    confidence?.toInt()
                                                }%\nTimestamp: ${
                                                    timestamp
                                                }"
                                            )

                                            .icon(
                                                BitmapDescriptorFactory
                                                    .defaultMarker(markerColor)
                                            )
                                    )
                                }
                            }
                        }
                }
            }
    }

    // Handle Permission Result
    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ) {

        super.onRequestPermissionsResult(
            requestCode,
            permissions,
            grantResults
        )

        if (
            requestCode == 1 &&
            grantResults.isNotEmpty() &&
            grantResults[0] == PackageManager.PERMISSION_GRANTED
        ) {

            recreate()
        }
    }
}