import { useEffect, useState } from "react"
import { collection, getDocs, doc, setDoc } from "firebase/firestore"
import { db } from "./firebase"
import Login from "./login"
import AdminDashboard from "./AdminDashboard"

function App() {
  const [userProfile, setUserProfile] = useState(null) // { email, role, region, name }

  useEffect(() => {
    // Run seeding ONLY after a Developer Admin has successfully logged in (authenticated session)
    if (userProfile && userProfile.role === "developer") {
      const seedDatabase = async () => {
        try {
          const usersCol = collection(db, "users")
          const snapshot = await getDocs(usersCol)
          if (snapshot.empty) {
            console.log("RoadGuard: Seeding initial database users...")
            
            // 1. Developer Admin
            await setDoc(doc(db, "users", "dev_admin_1"), {
              email: "developer@roadguard.ai",
              password: "password123",
              name: "Developer Admin",
              role: "developer"
            })
            
            // 2. Municipal Authority Admin for Hyderabad
            await setDoc(doc(db, "users", "hyd_admin_1"), {
              email: "hyd_admin@roadguard.ai",
              password: "password123",
              name: "Hyderabad Authority",
              role: "municipal_admin",
              region: "Hyderabad"
            })
            
            // 3. Municipal Authority Admin for Bengaluru
            await setDoc(doc(db, "users", "blr_admin_1"), {
              email: "blr_admin@roadguard.ai",
              password: "password123",
              name: "Bengaluru Authority",
              role: "municipal_admin",
              region: "Bengaluru"
            })
            
            // 3b. Municipal Authority Admin for Chennai
            await setDoc(doc(db, "users", "chn_admin_1"), {
              email: "chn_admin@roadguard.ai",
              password: "password123",
              name: "Chennai Authority",
              role: "municipal_admin",
              region: "Chennai"
            })
            
            // 4. Initial Municipal Crew members in Hyderabad
            await setDoc(doc(db, "users", "hyd_crew_1"), {
              email: "ravi@roadguard.ai",
              password: "password123",
              name: "Ravi Kumar",
              role: "crew",
              region: "Hyderabad",
              area: "Madhapur",
              street: "Hitech City Road",
              latitude: 17.4483,
              longitude: 78.3915
            })
            
            await setDoc(doc(db, "users", "hyd_crew_2"), {
              email: "srinivas@roadguard.ai",
              password: "password123",
              name: "Srinivas Rao",
              role: "crew",
              region: "Hyderabad",
              area: "Begumpet",
              street: "SP Road",
              latitude: 17.4411,
              longitude: 78.4731
            })
            
            await setDoc(doc(db, "users", "hyd_crew_3"), {
              email: "mohammed@roadguard.ai",
              password: "password123",
              name: "Mohammed Ali",
              role: "crew",
              region: "Hyderabad",
              area: "Charminar",
              street: "Pathergatti",
              latitude: 17.3616,
              longitude: 78.4747
            })

            // 4b. Initial Municipal Crew member in Chennai
            await setDoc(doc(db, "users", "chn_crew_1"), {
              email: "kartik@roadguard.ai",
              password: "password123",
              name: "Kartik Sundaram",
              role: "crew",
              region: "Chennai",
              area: "Porur",
              street: "Mount Poonamallee Road",
              latitude: 13.0280,
              longitude: 80.0250
            })

            console.log("RoadGuard: Database successfully seeded with test roles.")
          }
        } catch (err) {
          console.error("RoadGuard: Error seeding database: ", err)
        }
      }
      
      seedDatabase()
    }
  }, [userProfile])

  return (
    <>
      {userProfile ? (
        <AdminDashboard userProfile={userProfile} setUserProfile={setUserProfile} />
      ) : (
        <Login setUserProfile={setUserProfile} />
      )}
    </>
  )
}

export default App
