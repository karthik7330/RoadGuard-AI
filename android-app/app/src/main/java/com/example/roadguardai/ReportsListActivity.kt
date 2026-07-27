package com.example.roadguardai

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import java.util.Locale

class ReportsListActivity : AppCompatActivity() {

    private lateinit var listViewReports: ListView
    private lateinit var layoutEmptyState: LinearLayout
    private lateinit var txtHeaderTitle: TextView
    private lateinit var btnBack: View

    private val db = FirebaseFirestore.getInstance()
    private var listenerRegistration: ListenerRegistration? = null
    
    private val reportsList = ArrayList<HashMap<String, Any>>()
    private lateinit var adapter: PotholeReportAdapter

    private var currentUserId: String = ""
    private var currentUserRole: String = "public"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_reports_list)

        // Read session credentials
        val prefs = getSharedPreferences("roadguard_prefs", Context.MODE_PRIVATE)
        currentUserId = prefs.getString("user_id", "") ?: ""
        currentUserRole = prefs.getString("role", "public") ?: "public"

        listViewReports = findViewById(R.id.listViewReports)
        layoutEmptyState = findViewById(R.id.layoutEmptyState)
        txtHeaderTitle = findViewById(R.id.txtHeaderTitle)
        btnBack = findViewById(R.id.btnBack)

        btnBack.setOnClickListener {
            finish()
        }

        // Adjust header text based on user role
        if (currentUserRole == "crew") {
            txtHeaderTitle.text = "My Assigned Tasks"
        } else {
            txtHeaderTitle.text = "Track Road Potholes"
        }

        adapter = PotholeReportAdapter(
            this, 
            reportsList, 
            currentUserRole,
            onStatusChange = { reportId, newStatus ->
                updatePotholeStatus(reportId, newStatus)
            },
            onFakeAction = { reportId ->
                deletePotholeReport(reportId)
            }
        )
        listViewReports.adapter = adapter

        setupFirestoreListener()
    }

    private fun setupFirestoreListener() {
        // Query reports collection
        listenerRegistration = db.collection("reports")
            .addSnapshotListener { snapshots, error ->
                if (error != null) {
                    Toast.makeText(this, "Error syncing list: ${error.message}", Toast.LENGTH_LONG).show()
                    return@addSnapshotListener
                }

                if (snapshots != null) {
                    reportsList.clear()
                    for (doc in snapshots.documents) {
                        val data = doc.data
                        if (data != null) {
                            val mapData = HashMap<String, Any>(data)
                            mapData["id"] = doc.id
                            
                            // Filter logic: if crew member, show only their assigned potholes
                            if (currentUserRole == "crew") {
                                val assignedId = data["assignedCrewId"] as? String
                                if (assignedId == currentUserId) {
                                    reportsList.add(mapData)
                                }
                            } else {
                                // Public users see everything
                                reportsList.add(mapData)
                            }
                        }
                    }

                    // Sort by timestamp descending
                    reportsList.sortByDescending { (it["timestamp"] as? Long) ?: 0L }

                    adapter.notifyDataSetChanged()

                    if (reportsList.isEmpty()) {
                        layoutEmptyState.visibility = View.VISIBLE
                        listViewReports.visibility = View.GONE
                    } else {
                        layoutEmptyState.visibility = View.GONE
                        listViewReports.visibility = View.VISIBLE
                    }
                }
            }
    }

    private fun updatePotholeStatus(reportId: String, newStatus: String) {
        db.collection("reports").document(reportId)
            .update("status", newStatus)
            .addOnSuccessListener {
                Toast.makeText(this, "Status updated to $newStatus!", Toast.LENGTH_SHORT).show()
            }
            .addOnFailureListener { e ->
                Toast.makeText(this, "Failed to update: ${e.message}", Toast.LENGTH_LONG).show()
            }
    }

    private fun deletePotholeReport(reportId: String) {
        db.collection("reports").document(reportId)
            .delete()
            .addOnSuccessListener {
                Toast.makeText(this, "Pothole report removed as Fake!", Toast.LENGTH_SHORT).show()
            }
            .addOnFailureListener { e ->
                Toast.makeText(this, "Failed to remove: ${e.message}", Toast.LENGTH_LONG).show()
            }
    }

    override fun onDestroy() {
        super.onDestroy()
        listenerRegistration?.remove()
    }

    // Custom List View Adapter
    class PotholeReportAdapter(
        private val context: Context,
        private val list: ArrayList<HashMap<String, Any>>,
        private val userRole: String,
        private val onStatusChange: (String, String) -> Unit,
        private val onFakeAction: (String) -> Unit
    ) : BaseAdapter() {

        override fun getCount(): Int = list.size
        override fun getItem(position: Int): Any = list[position]
        override fun getItemId(position: Int): Long = position.toLong()

        override fun getView(position: Int, parentView: View?, parent: ViewGroup?): View {
            val view = parentView ?: LayoutInflater.from(context)
                .inflate(R.layout.item_pothole_report, parent, false)

            val txtPrediction = view.findViewById<TextView>(R.id.txtItemPrediction)
            val txtStatus = view.findViewById<TextView>(R.id.txtItemStatus)
            val txtConfidence = view.findViewById<TextView>(R.id.txtItemConfidence)
            val txtLocation = view.findViewById<TextView>(R.id.txtItemLocation)
            val txtDistance = view.findViewById<TextView>(R.id.txtItemDistance)
            val btnView = view.findViewById<TextView>(R.id.btnItemView)
            val layoutCrewActions = view.findViewById<LinearLayout>(R.id.layoutCrewActions)
            val layoutCrewVerification = view.findViewById<LinearLayout>(R.id.layoutCrewVerification)
            val btnVerify = view.findViewById<Button>(R.id.btnItemVerify)
            val btnFake = view.findViewById<Button>(R.id.btnItemFake)
            val btnRepair = view.findViewById<Button>(R.id.btnItemRepair)

            val report = list[position]
            val reportId = report["id"] as String
            val prediction = report["prediction"] as? String ?: "Pothole Anomaly"
            val status = report["status"] as? String ?: "Pending"
            
            // Handle double vs long for confidence
            val confidenceVal = when (val conf = report["confidence"]) {
                is Double -> conf
                is Long -> conf.toDouble()
                is String -> conf.toDoubleOrNull() ?: 0.0
                else -> 0.0
            }

            val lat = when (val l = report["latitude"]) {
                is Double -> l
                is Long -> l.toDouble()
                is String -> l.toDoubleOrNull() ?: 0.0
                else -> 0.0
            }
            val lng = when (val g = report["longitude"]) {
                is Double -> g
                is Long -> g.toDouble()
                is String -> g.toDoubleOrNull() ?: 0.0
                else -> 0.0
            }

            txtPrediction.text = prediction
            txtConfidence.text = "Confidence: %.1f%% certainty".format(confidenceVal)
            txtLocation.text = "Lat: %.6f, Lng: %.6f".format(lat, lng)

            // Dynamic Status badge styling
            txtStatus.text = status
            when (status.lowercase(Locale.ROOT)) {
                "repaired" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_repaired)
                    txtStatus.setTextColor(context.getColor(R.color.colorAccentGreen))
                }
                "verified", "approved" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_verified)
                    txtStatus.setTextColor(context.getColor(R.color.colorPrimary))
                }
                else -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_pending)
                    txtStatus.setTextColor(context.getColor(R.color.colorAccentAmber))
                }
            }

            // Crew proximity distance info
            val distance = report["assignedDistanceKm"] as? String
            val area = report["assignedCrewArea"] as? String
            if (userRole == "crew" && distance != null) {
                txtDistance.visibility = View.VISIBLE
                txtDistance.text = "Assigned Area: ${area ?: "Station"} ($distance km away)"
            } else {
                txtDistance.visibility = View.GONE
            }

            // View Pothole Image link action
            val imageUrl = report["imageUrl"] as? String
            if (imageUrl != null && imageUrl.isNotEmpty()) {
                btnView.visibility = View.VISIBLE
                btnView.setOnClickListener {
                    val intent = Intent(context, ResultActivity::class.java).apply {
                        putExtra("imageUri", imageUrl)
                        putExtra("prediction", prediction)
                        putExtra("confidence", confidenceVal)
                    }
                    context.startActivity(intent)
                }
            } else {
                btnView.visibility = View.GONE
            }

            // Crew actions row visibility
            if (userRole == "crew" && status.lowercase(Locale.ROOT) != "repaired") {
                layoutCrewActions.visibility = View.VISIBLE
                
                // If status is Verified/Approved, hide Step 1 Verification buttons (Verify & Fake)
                if (status.lowercase(Locale.ROOT) == "verified" || status.lowercase(Locale.ROOT) == "approved") {
                    layoutCrewVerification.visibility = View.GONE
                } else {
                    layoutCrewVerification.visibility = View.VISIBLE
                }

                btnVerify.setOnClickListener {
                    onStatusChange(reportId, "Verified")
                }
                btnFake.setOnClickListener {
                    onFakeAction(reportId)
                }
                btnRepair.setOnClickListener {
                    onStatusChange(reportId, "Repaired")
                }
            } else {
                layoutCrewActions.visibility = View.GONE
            }

            return view
        }
    }
}
