package com.example.roadguardai

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.graphics.Bitmap
import android.app.Activity
import java.io.File
import java.io.FileOutputStream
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
    private var pendingRepairReportId: String? = null
    private val CAMERA_REQUEST_CODE = 201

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
            },
            onRateSubmitted = { reportId, rating, reassignCount ->
                submitPotholeRating(reportId, rating, reassignCount)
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
        val currentReport = reportsList.find { it["id"] == reportId }
        val currentStatus = currentReport?.get("status") as? String ?: ""
        
        if (newStatus == "Repaired" && currentStatus.lowercase(Locale.ROOT) == "escalated") {
            pendingRepairReportId = reportId
            openCamera()
            return
        }

        val updates = HashMap<String, Any?>()
        updates["status"] = newStatus
        if (newStatus == "Repaired") {
            updates["rating"] = com.google.firebase.firestore.FieldValue.delete()
        }

        db.collection("reports").document(reportId)
            .update(updates)
            .addOnSuccessListener {
                Toast.makeText(this, "Status updated to $newStatus!", Toast.LENGTH_SHORT).show()
            }
            .addOnFailureListener { e ->
                Toast.makeText(this, "Failed to update: ${e.message}", Toast.LENGTH_LONG).show()
            }
    }

    private fun submitPotholeRating(reportId: String, rating: Int, reassignCount: Int) {
        val updates = HashMap<String, Any>()
        updates["rating"] = rating
        if (rating <= 2) {
            if (reassignCount >= 1) {
                updates["status"] = "Escalated"
            } else {
                updates["status"] = "Reassigned"
                updates["reassignCount"] = reassignCount + 1
            }
        }
        
        db.collection("reports").document(reportId)
            .update(updates)
            .addOnSuccessListener {
                if (rating <= 2) {
                    if (reassignCount >= 1) {
                        Toast.makeText(this, "Low rating submitted! Pothole ESCALATED to regional admin.", Toast.LENGTH_LONG).show()
                    } else {
                        Toast.makeText(this, "Low rating submitted! Pothole reassigned.", Toast.LENGTH_LONG).show()
                    }
                } else {
                    Toast.makeText(this, "Thank you for rating the repair!", Toast.LENGTH_SHORT).show()
                }
            }
            .addOnFailureListener { e ->
                Toast.makeText(this, "Failed to submit rating: ${e.message}", Toast.LENGTH_LONG).show()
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

    private fun openCamera() {
        val cameraIntent = Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE)
        if (cameraIntent.resolveActivity(packageManager) != null) {
            startActivityForResult(cameraIntent, CAMERA_REQUEST_CODE)
        } else {
            Toast.makeText(this, "Camera application not available", Toast.LENGTH_SHORT).show()
        }
    }

    private fun bitmapToUri(bitmap: Bitmap): Uri {
        val file = File(cacheDir, "verify_${System.currentTimeMillis()}.jpg")
        FileOutputStream(file).use { outputStream ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, 95, outputStream)
        }
        return Uri.fromFile(file)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == CAMERA_REQUEST_CODE && resultCode == Activity.RESULT_OK && data != null) {
            val photo = data.extras?.get("data") as? Bitmap
            val reportId = pendingRepairReportId
            if (photo != null && reportId != null) {
                val imageUri = bitmapToUri(photo)
                uploadVerificationPhoto(reportId, imageUri)
            } else {
                Toast.makeText(this, "Failed to capture verification image", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun uploadVerificationPhoto(reportId: String, imageUri: Uri) {
        val progressToast = Toast.makeText(this, "Uploading verification photo to Cloudinary...", Toast.LENGTH_LONG)
        progressToast.show()
        
        CloudinaryHelper.uploadImage(
            this,
            imageUri,
            onSuccess = { imageUrl ->
                runOnUiThread {
                    progressToast.cancel()
                    completeEscalatedRepair(reportId, imageUrl)
                }
            },
            onFailure = { error ->
                runOnUiThread {
                    progressToast.cancel()
                    Toast.makeText(this, "Cloudinary upload failed: $error", Toast.LENGTH_LONG).show()
                }
            }
        )
    }

    private fun completeEscalatedRepair(reportId: String, imageUrl: String) {
        val updates = HashMap<String, Any?>()
        updates["status"] = "Verification Pending"
        updates["repairVerificationImageUrl"] = imageUrl
        
        db.collection("reports").document(reportId)
            .update(updates)
            .addOnSuccessListener {
                Toast.makeText(this, "Verification photo uploaded! Repair is pending admin approval.", Toast.LENGTH_LONG).show()
            }
            .addOnFailureListener { e ->
                Toast.makeText(this, "Failed to save repair: ${e.message}", Toast.LENGTH_LONG).show()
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
        private val onFakeAction: (String) -> Unit,
        private val onRateSubmitted: (String, Int, Int) -> Unit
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
            val btnRate = view.findViewById<TextView>(R.id.btnItemRate)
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
            txtLocation.text = "🧭 Navigate to Pothole"
            txtLocation.setOnClickListener {
                val gmmIntentUri = Uri.parse("google.navigation:q=$lat,$lng")
                val mapIntent = Intent(Intent.ACTION_VIEW, gmmIntentUri)
                mapIntent.setPackage("com.google.android.apps.maps")
                if (mapIntent.resolveActivity(context.packageManager) != null) {
                    context.startActivity(mapIntent)
                } else {
                    val fallbackUri = Uri.parse("geo:$lat,$lng?q=$lat,$lng")
                    val fallbackIntent = Intent(Intent.ACTION_VIEW, fallbackUri)
                    context.startActivity(fallbackIntent)
                }
            }

            // Dynamic Status badge styling
            txtStatus.text = status
            when (status.lowercase(Locale.ROOT)) {
                "repaired" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_repaired)
                    txtStatus.setTextColor(context.getColor(R.color.colorAccentGreen))
                }
                "reassigned" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_reassigned)
                    txtStatus.setTextColor(context.getColor(android.R.color.holo_red_dark))
                }
                "escalated" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_escalated)
                    txtStatus.setTextColor(context.getColor(android.R.color.holo_orange_dark))
                }
                "verified", "approved" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_verified)
                    txtStatus.setTextColor(context.getColor(R.color.colorPrimary))
                }
                "verification pending" -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_pending)
                    txtStatus.setTextColor(context.getColor(R.color.colorAccentAmber))
                }
                else -> {
                    txtStatus.setBackgroundResource(R.drawable.bg_badge_pending)
                    txtStatus.setTextColor(context.getColor(R.color.colorAccentAmber))
                }
            }

            // Rating feature link visibility
            if (userRole == "public" && status.lowercase(Locale.ROOT) == "repaired") {
                btnRate.visibility = View.VISIBLE
                val existingRating = report["rating"]
                val reassignCount = (report["reassignCount"] as? Long ?: 0L).toInt()
                if (existingRating != null) {
                    val ratingVal = when (existingRating) {
                        is Double -> existingRating.toInt()
                        is Long -> existingRating.toInt()
                        is String -> existingRating.toIntOrNull() ?: 5
                        else -> 5
                    }
                    btnRate.text = "Rated: $ratingVal ★ (Change)"
                } else {
                    btnRate.text = "⭐ Rate Repair Quality"
                }
                btnRate.setOnClickListener {
                    showRatingDialog(reportId, reassignCount)
                }
            } else {
                btnRate.visibility = View.GONE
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
            if (userRole == "crew" && status.lowercase(Locale.ROOT) != "repaired" && status.lowercase(Locale.ROOT) != "verification pending") {
                layoutCrewActions.visibility = View.VISIBLE
                
                // If status is Verified/Approved or Escalated, hide Step 1 Verification buttons (Verify & Fake)
                if (status.lowercase(Locale.ROOT) == "verified" || status.lowercase(Locale.ROOT) == "approved" || status.lowercase(Locale.ROOT) == "escalated") {
                    layoutCrewVerification.visibility = View.GONE
                } else {
                    layoutCrewVerification.visibility = View.VISIBLE
                }

                if (status.lowercase(Locale.ROOT) == "escalated") {
                    btnRepair.text = "Upload Repair Proof"
                } else {
                    btnRepair.text = "Mark Repaired"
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

        private fun showRatingDialog(reportId: String, reassignCount: Int) {
            val ratings = arrayOf("⭐ Very Bad", "⭐⭐ Bad", "⭐⭐⭐ Fair", "⭐⭐⭐⭐ Good", "⭐⭐⭐⭐⭐ Excellent")
            var selectedRating = 4
            
            androidx.appcompat.app.AlertDialog.Builder(context)
                .setTitle("Rate Repair Quality")
                .setSingleChoiceItems(ratings, 3) { _, which ->
                    selectedRating = which + 1
                }
                .setPositiveButton("Submit") { dialog, _ ->
                    dialog.dismiss()
                    onRateSubmitted(reportId, selectedRating, reassignCount)
                }
                .setNegativeButton("Cancel") { dialog, _ ->
                    dialog.dismiss()
                }
                .show()
        }
    }
}
