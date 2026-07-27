package com.example.roadguardai

import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import java.util.Locale

class ForgotPasswordActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_forgot_password)

        val etResetEmail = findViewById<EditText>(R.id.etResetEmail)
        val btnSendReset = findViewById<Button>(R.id.btnSendReset)
        val tvBackToLogin = findViewById<TextView>(R.id.tvBackToLogin)

        tvBackToLogin.setOnClickListener {
            finish()
        }

        btnSendReset.setOnClickListener {
            val email = etResetEmail.text.toString().trim()

            if (email.isEmpty()) {
                Toast.makeText(this, "Please enter your email", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            btnSendReset.isEnabled = false
            Toast.makeText(this, "Verifying email account...", Toast.LENGTH_SHORT).show()

            // 1. Query Firestore users collection first to see if it's a Crew / Admin member
            FirebaseFirestore.getInstance().collection("users")
                .whereEqualTo("email", email.lowercase(Locale.ROOT))
                .get()
                .addOnSuccessListener { documents ->
                    if (!documents.isEmpty) {
                        btnSendReset.isEnabled = true
                        // Alert user that crew/admin accounts cannot reset passwords via Auth
                        Toast.makeText(
                            this,
                            "Admin/Crew accounts are managed. Contact administrator to reset credentials.",
                            Toast.LENGTH_LONG
                        ).show()
                    } else {
                        // 2. If not found in custom Firestore users, send standard Firebase Auth reset link
                        sendFirebaseReset(email, btnSendReset)
                    }
                }
                .addOnFailureListener {
                    // Fallback to Firebase Auth send reset directly on connection/permission failure
                    sendFirebaseReset(email, btnSendReset)
                }
        }
    }

    private fun sendFirebaseReset(email: String, btnSendReset: Button) {
        FirebaseAuth.getInstance().sendPasswordResetEmail(email)
            .addOnCompleteListener { task ->
                btnSendReset.isEnabled = true
                if (task.isSuccessful) {
                    Toast.makeText(this, "Password reset email sent!", Toast.LENGTH_LONG).show()
                    finish()
                } else {
                    Toast.makeText(this, "Error: ${task.exception?.message}", Toast.LENGTH_LONG).show()
                }
            }
    }
}
