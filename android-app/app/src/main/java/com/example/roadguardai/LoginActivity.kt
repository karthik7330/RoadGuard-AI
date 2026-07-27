package com.example.roadguardai

import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore

class LoginActivity : AppCompatActivity() {

    private lateinit var auth: FirebaseAuth

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 1. Session Autologin Check
        val prefs = getSharedPreferences("roadguard_prefs", MODE_PRIVATE)
        val isLoggedIn = prefs.getBoolean("is_logged_in", false)
        if (isLoggedIn) {
            startActivity(Intent(this, MainActivity::class.java))
            finish()
            return
        }

        setContentView(R.layout.activity_login)

        auth = FirebaseAuth.getInstance()

        val etEmail = findViewById<EditText>(R.id.etEmail)
        val etPassword = findViewById<EditText>(R.id.etPassword)
        val btnLogin = findViewById<Button>(R.id.btnLogin)
        val tvSignup = findViewById<TextView>(R.id.tvSignup)
        val tvForgotPassword = findViewById<TextView>(R.id.tvForgotPassword)

        tvSignup.setOnClickListener {
            startActivity(Intent(this, SignupActivity::class.java))
        }

        tvForgotPassword.setOnClickListener {
            startActivity(Intent(this, ForgotPasswordActivity::class.java))
        }

        btnLogin.setOnClickListener {
            val email = etEmail.text.toString().trim()
            val password = etPassword.text.toString()

            if (email.isEmpty() || password.isEmpty()) {
                Toast.makeText(this, "Enter all fields", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            btnLogin.isEnabled = false
            Toast.makeText(this, "Checking credentials...", Toast.LENGTH_SHORT).show()

            // 2. Query Firestore collection first (to authenticate seeded/custom Admin/Crew roles)
            FirebaseFirestore.getInstance().collection("users")
                .whereEqualTo("email", email.lowercase())
                .get()
                .addOnSuccessListener { documents ->
                    if (!documents.isEmpty) {
                        val userDoc = documents.documents[0]
                        val dbPassword = userDoc.getString("password")
                        val role = userDoc.getString("role") ?: "crew"
                        val name = userDoc.getString("name") ?: "User"

                        if (dbPassword == password) {
                            // Save session state to SharedPreferences
                            prefs.edit()
                                .putString("user_id", userDoc.id)
                                .putString("email", email)
                                .putString("role", role)
                                .putString("name", name)
                                .putBoolean("is_logged_in", true)
                                .apply()

                            Toast.makeText(this, "Login Successful: $name ($role)", Toast.LENGTH_SHORT).show()
                            startActivity(Intent(this, MainActivity::class.java))
                            finish()
                        } else {
                            btnLogin.isEnabled = true
                            Toast.makeText(this, "Incorrect password", Toast.LENGTH_SHORT).show()
                        }
                    } else {
                        // 3. Fallback to Firebase Native Auth (for public sign-ups)
                        performFirebaseAuth(email, password, btnLogin, prefs)
                    }
                }
                .addOnFailureListener { e ->
                    // Fallback to Firebase Native Auth directly on network/permission error
                    performFirebaseAuth(email, password, btnLogin, prefs)
                }
        }
    }

    private fun performFirebaseAuth(email: String, password: String, btnLogin: Button, prefs: android.content.SharedPreferences) {
        auth.signInWithEmailAndPassword(email, password)
            .addOnCompleteListener { task ->
                btnLogin.isEnabled = true
                if (task.isSuccessful) {
                    val firebaseUser = auth.currentUser
                    prefs.edit()
                        .putString("user_id", firebaseUser?.uid)
                        .putString("email", email)
                        .putString("role", "public")
                        .putString("name", firebaseUser?.displayName ?: "Public User")
                        .putBoolean("is_logged_in", true)
                        .apply()

                    Toast.makeText(this, "Login Successful", Toast.LENGTH_SHORT).show()
                    startActivity(Intent(this, MainActivity::class.java))
                    finish()
                } else {
                    Toast.makeText(this, "Login Failed: ${task.exception?.message}", Toast.LENGTH_SHORT).show()
                }
            }
    }
}