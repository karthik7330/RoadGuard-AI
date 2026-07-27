package com.example.roadguardai

import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.Toast

import androidx.appcompat.app.AppCompatActivity

import com.google.firebase.auth.FirebaseAuth

class SignupActivity : AppCompatActivity() {

    private lateinit var auth: FirebaseAuth

    override fun onCreate(savedInstanceState: Bundle?) {

        super.onCreate(savedInstanceState)

        setContentView(R.layout.activity_signup)

        auth = FirebaseAuth.getInstance()

        val etEmail =
            findViewById<EditText>(
                R.id.etSignupEmail
            )

        val etPassword =
            findViewById<EditText>(
                R.id.etSignupPassword
            )

        val btnSignup =
            findViewById<Button>(
                R.id.btnSignup
            )

        btnSignup.setOnClickListener {

            val email =
                etEmail.text.toString()

            val password =
                etPassword.text.toString()

            if (
                email.isEmpty() ||
                password.isEmpty()
            ) {

                Toast.makeText(
                    this,
                    "Enter all fields",
                    Toast.LENGTH_SHORT
                ).show()

                return@setOnClickListener
            }

            auth.createUserWithEmailAndPassword(
                email,
                password
            )

                .addOnCompleteListener { task ->

                    if (task.isSuccessful) {
                        Toast.makeText(this, "Signup Successful", Toast.LENGTH_SHORT).show()
                        
                        val firebaseUser = auth.currentUser
                        val prefs = getSharedPreferences("roadguard_prefs", MODE_PRIVATE)
                        prefs.edit()
                            .putString("user_id", firebaseUser?.uid)
                            .putString("email", email)
                            .putString("role", "public")
                            .putString("name", "Public User")
                            .putBoolean("is_logged_in", true)
                            .apply()

                        startActivity(Intent(this, MainActivity::class.java))
                        finish()

                    } else {

                        Toast.makeText(
                            this,
                            "Signup Failed: ${task.exception?.message}",
                            Toast.LENGTH_SHORT
                        ).show()
                    }
                }
        }
    }
}