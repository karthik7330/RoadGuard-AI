package com.example.roadguardai

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration

class MainActivity : AppCompatActivity() {

    private lateinit var layoutPublic: LinearLayout
    private lateinit var layoutCrew: LinearLayout
    
    private lateinit var txtWelcomeTitle: TextView
    private lateinit var txtWelcomeSubtitle: TextView
    
    private lateinit var txtTotalAssigned: TextView
    private lateinit var txtPendingRepairs: TextView
    private lateinit var txtCriticalAlerts: TextView

    private val db = FirebaseFirestore.getInstance()
    private var metricsListener: ListenerRegistration? = null

    private var currentUserId: String = ""
    private var currentUserRole: String = "public"
    private var currentUserName: String = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        // Read local session preferences
        val prefs = getSharedPreferences("roadguard_prefs", Context.MODE_PRIVATE)
        currentUserId = prefs.getString("user_id", "") ?: ""
        currentUserRole = prefs.getString("role", "public") ?: "public"
        currentUserName = prefs.getString("name", "User") ?: "User"

        layoutPublic = findViewById(R.id.layoutPublic)
        layoutCrew = findViewById(R.id.layoutCrew)
        txtWelcomeTitle = findViewById(R.id.txtWelcomeTitle)
        txtWelcomeSubtitle = findViewById(R.id.txtWelcomeSubtitle)
        
        txtTotalAssigned = findViewById(R.id.txtTotalAssigned)
        txtPendingRepairs = findViewById(R.id.txtPendingRepairs)
        txtCriticalAlerts = findViewById(R.id.txtCriticalAlerts)

        // Adjust home interface layout dynamically based on role
        if (currentUserRole == "crew") {
            layoutCrew.visibility = View.VISIBLE
            layoutPublic.visibility = View.GONE
            
            txtWelcomeTitle.text = "Hello, $currentUserName"
            txtWelcomeSubtitle.text = "Municipal Road Crew Portal"
            
            // Set up real-time listener for crew dashboard metrics calculation
            setupMetricsListener()
        } else {
            layoutCrew.visibility = View.GONE
            layoutPublic.visibility = View.VISIBLE
            
            txtWelcomeTitle.text = "Welcome to RoadGuard"
            txtWelcomeSubtitle.text = "Public Reporting Portal"
        }

        // Public Listeners
        val uploadBtn = findViewById<View>(R.id.btnUpload)
        uploadBtn.setOnClickListener {
            startActivity(Intent(this, UploadActivity::class.java))
        }

        val trackPotholesBtn = findViewById<View>(R.id.btnTrackPotholes)
        trackPotholesBtn.setOnClickListener {
            startActivity(Intent(this, ReportsListActivity::class.java))
        }

        // Crew Listeners
        val mapBtn = findViewById<View>(R.id.btnMap)
        mapBtn.setOnClickListener {
            startActivity(Intent(this, MapActivity::class.java))
        }

        val crewTasksBtn = findViewById<View>(R.id.btnCrewTasks)
        crewTasksBtn.setOnClickListener {
            startActivity(Intent(this, ReportsListActivity::class.java))
        }

        // Sign Out Button (Common)
        val signOutBtn = findViewById<View>(R.id.btnSignOut)
        signOutBtn.setOnClickListener {
            // Clear local preferences session
            prefs.edit().clear().apply()

            // Sign out from Auth
            FirebaseAuth.getInstance().signOut()

            // Redirect back to LoginActivity
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
        }
    }

    private fun setupMetricsListener() {
        // Query reports to calculate assigned metrics
        metricsListener = db.collection("reports")
            .addSnapshotListener { snapshots, error ->
                if (error != null) {
                    Toast.makeText(this, "Metrics error: ${error.message}", Toast.LENGTH_SHORT).show()
                    return@addSnapshotListener
                }

                if (snapshots != null) {
                    var assignedCount = 0
                    var pendingCount = 0
                    var criticalCount = 0

                    for (doc in snapshots.documents) {
                        val assignedId = doc.getString("assignedCrewId")
                        if (assignedId == currentUserId) {
                            assignedCount++
                            
                            val status = doc.getString("status") ?: "Pending"
                            val isRepaired = status.equals("repaired", ignoreCase = true)
                            
                            if (!isRepaired) {
                                pendingCount++
                                
                                val confidence = when (val confVal = doc.get("confidence")) {
                                    is Double -> confVal
                                    is Long -> confVal.toDouble()
                                    is String -> confVal.toDoubleOrNull() ?: 0.0
                                    else -> 0.0
                                }
                                
                                if (confidence > 80.0) {
                                    criticalCount++
                                }
                            }
                        }
                    }

                    txtTotalAssigned.text = assignedCount.toString()
                    txtPendingRepairs.text = pendingCount.toString()
                    txtCriticalAlerts.text = criticalCount.toString()
                }
            }
    }

    override fun onDestroy() {
        super.onDestroy()
        metricsListener?.remove()
    }
}