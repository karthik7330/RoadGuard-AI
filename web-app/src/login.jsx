import { useState } from "react"
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth"
import { collection, query, where, getDocs } from "firebase/firestore"
import { auth, db } from "./firebase"

function Login({ setUserProfile }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  // Forgot password state variables
  const [isForgotMode, setIsForgotMode] = useState(false)
  const [resetEmail, setResetEmail] = useState("")
  const [resetSuccess, setResetSuccess] = useState("")
  const [resetError, setResetError] = useState("")
  const [isResetLoading, setIsResetLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!email || !password) {
      setErrorMsg("Please fill in all fields.")
      return
    }
    setErrorMsg("")
    setIsLoading(true)

    let userData = null
    let userDocId = ""
    try {
      // 1. Query Firestore database for custom role credentials
      const q = query(collection(db, "users"), where("email", "==", email.toLowerCase().trim()))
      const snapshot = await getDocs(q)
      
      if (!snapshot.empty) {
        userDocId = snapshot.docs[0].id
        userData = snapshot.docs[0].data()
      }
    } catch (e) {
      console.warn("Firestore pre-auth user lookup blocked/failed, falling back to Native Auth:", e)
    }

    try {
      if (userData) {
        if (userData.password === password) {
          // Crew members can only use the Android mobile application
          if (userData.role === "crew") {
            setErrorMsg("Municipal Crew members can only log in using the RoadGuard Android app.")
            setIsLoading(false)
            return
          }
          
          setUserProfile({
            id: userDocId,
            email: userData.email,
            role: userData.role,
            region: userData.region || "",
            name: userData.name || "Administrator"
          })
          setIsLoading(false)
          return
        } else {
          setErrorMsg("Incorrect credentials. Please verify your password.")
          setIsLoading(false)
          return
        }
      }

      // 2. Fallback to Firebase Native Auth (if user was registered there directly or if Firestore query failed/was empty)
      const userCredential = await signInWithEmailAndPassword(auth, email, password)
      const fbUser = userCredential.user
      
      // Dynamic fallback role inference based on email domain/handle
      let role = "developer"
      let region = ""
      if (email.includes("municipal") || email.includes("hyd") || email.includes("blr")) {
        role = "municipal_admin"
        region = email.includes("blr") ? "Bengaluru" : "Hyderabad"
      }
      
      setUserProfile({
        id: fbUser.uid,
        email: fbUser.email,
        role: role,
        region: region,
        name: fbUser.displayName || (role === "developer" ? "Developer Admin" : "Municipal Authority")
      })
    } catch (error) {
      console.error("Login failure:", error)
      setErrorMsg(error.message || "Failed to authenticate. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    if (!resetEmail) {
      setResetError("Please enter your email address.")
      return
    }
    setResetError("")
    setResetSuccess("")
    setIsResetLoading(true)

    try {
      // Check if email is in the Firestore users collection (Admin/Crew)
      const q = query(collection(db, "users"), where("email", "==", resetEmail.toLowerCase().trim()))
      const snapshot = await getDocs(q)
      
      if (!snapshot.empty) {
        setResetError("Admin/Crew accounts are managed by regional municipal administrators. Please contact your system administrator to reset your credentials.")
        setIsResetLoading(false)
        return
      }

      // Send Firebase Auth password reset email
      await sendPasswordResetEmail(auth, resetEmail.trim())
      setResetSuccess("Password reset email sent! Please check your inbox.")
      setResetEmail("")
    } catch (error) {
      console.error("Password reset failure:", error)
      setResetError(error.message || "Failed to send reset email. Verify your address is correct.")
    } finally {
      setIsResetLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen flex justify-center items-center bg-slate-950 overflow-hidden font-sans">
      {/* Dynamic Ambient Blur Mesh Background */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-1/4 left-1/4 w-[350px] h-[350px] bg-indigo-600/20 rounded-full mix-blend-screen filter blur-[80px] animate-mesh-slow"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-emerald-600/10 rounded-full mix-blend-screen filter blur-[100px] animate-mesh-slow" style={{ animationDelay: "-8s" }}></div>
        <div className="absolute top-1/2 left-2/3 w-[300px] h-[300px] bg-violet-600/15 rounded-full mix-blend-screen filter blur-[90px] animate-mesh-slow" style={{ animationDelay: "-15s" }}></div>
      </div>

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-grid-pattern z-0"></div>

      {/* Login Card Container */}
      <div className="relative z-10 w-full max-w-[440px] px-6">
        <div className="backdrop-blur-xl bg-slate-900/70 border border-slate-800/80 rounded-3xl p-8 md:p-10 shadow-[0_0_50px_0_rgba(99,102,241,0.15)] transition-all duration-300">
          
          {/* Brand/Logo Section */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-slate-950/60 border border-slate-800 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-indigo-500/10">
              <svg className="w-9 h-9 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M9 10h6" />
                <path d="M12 8v8" />
              </svg>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white mb-2">
              RoadGuard <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">AI</span>
            </h1>
            <p className="text-slate-400 text-sm text-center font-medium">
              Multi-Role Road Safety Admin Portal
            </p>
          </div>

          {/* DYNAMIC FORM VIEWS */}
          {!isForgotMode ? (
            /* ========================================= */
            /* LOGIN FORM VIEW                           */
            /* ========================================= */
            <form onSubmit={handleLogin} className="space-y-5">
              {errorMsg && (
                <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-xs font-semibold leading-relaxed flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                  </svg>
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="admin@roadguard.ai"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3.5 rounded-xl outline-none transition duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm"
                  required
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(true)
                      setResetEmail("")
                      setResetSuccess("")
                      setResetError("")
                    }}
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition duration-150 outline-none"
                  >
                    Forgot?
                  </button>
                </div>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3.5 rounded-xl outline-none transition duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full relative group overflow-hidden bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold p-3.5 rounded-xl shadow-lg shadow-indigo-600/30 transition-all duration-300 transform active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none mt-2 text-sm"
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {isLoading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <span>Access Dashboard</span>
                  )}
                </span>
              </button>
            </form>
          ) : (
            /* ========================================= */
            /* FORGOT PASSWORD FORM VIEW                 */
            /* ========================================= */
            <form onSubmit={handleResetPassword} className="space-y-5">
              <h2 className="text-xl font-bold text-white mb-1">Reset Password</h2>
              <p className="text-slate-400 text-xs leading-relaxed">
                Enter your email address below. If you are a public user, we will send you a password reset link.
              </p>

              {resetError && (
                <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-xs font-semibold leading-relaxed flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                  </svg>
                  <span>{resetError}</span>
                </div>
              )}

              {resetSuccess && (
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-xl text-xs font-semibold leading-relaxed flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                  </svg>
                  <span>{resetSuccess}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="user@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3.5 rounded-xl outline-none transition duration-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isResetLoading}
                className="w-full relative group overflow-hidden bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold p-3.5 rounded-xl shadow-lg shadow-indigo-600/30 transition-all duration-300 transform active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none mt-2 text-sm"
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {isResetLoading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Sending Email...</span>
                    </>
                  ) : (
                    <span>Send Reset Email</span>
                  )}
                </span>
              </button>

              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => setIsForgotMode(false)}
                  className="text-xs font-semibold text-slate-400 hover:text-white transition duration-150 outline-none"
                >
                  ← Back to Login
                </button>
              </div>
            </form>
          )}

          {/* Card Footer */}
          <div className="mt-8 text-center text-xs text-slate-500 border-t border-slate-800/80 pt-6">
            Shielding Roads, Saving Lives. &copy; {new Date().getFullYear()} RoadGuard AI.
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login