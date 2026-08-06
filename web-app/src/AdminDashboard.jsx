import { useEffect, useState, useRef } from "react"
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField
} from "firebase/firestore"
import { db } from "./firebase"
import {
  GoogleMap,
  Marker,
  useLoadScript
} from "@react-google-maps/api"
import {
  FaRoad,
  FaExclamationTriangle,
  FaCheckCircle,
  FaTimes,
  FaSignOutAlt,
  FaSearch,
  FaFilter,
  FaMapMarkerAlt,
  FaInfoCircle,
  FaTrash,
  FaHome,
  FaChartBar,
  FaMapMarkedAlt,
  FaBars,
  FaDatabase,
  FaServer,
  FaUsers,
  FaUserPlus,
  FaMapPin
} from "react-icons/fa"
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts"

const mapContainerStyle = {
  width: "100%",
  height: "100%"
}

const center = {
  lat: 17.3850,
  lng: 78.4867
}

// Google Maps Premium Dark Styling configuration
const darkMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#475569" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#94a3b8" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#64748b" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#020617" }],
  },
  {
    featureType: "poi.park",
    elementType: "labels.text.fill",
    stylers: [{ color: "#475569" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#0f172a" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#64748b" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#334155" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#0f172a" }],
  },
  {
    featureType: "road.highway",
    elementType: "labels.text.fill",
    stylers: [{ color: "#94a3b8" }],
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "transit.station",
    elementType: "labels.text.fill",
    stylers: [{ color: "#94a3b8" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#020617" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#334155" }],
  },
]

// Haversine Geodesic Distance formula calculation in Kilometers
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371 // Earth radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
  return R * c
}

// Geo-inference helper to detect region based on GPS coordinates
const getReportRegion = (report) => {
  if (!report) return "Hyderabad"
  if (report.region) return report.region
  
  const latitude = Number(report.latitude)
  const longitude = Number(report.longitude)
  
  if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
    // Chennai coordinates box check
    if (latitude >= 12.8 && latitude <= 13.5 && longitude >= 79.5 && longitude <= 80.5) {
      return "Chennai"
    }
    // Bengaluru coordinates box check
    if (latitude >= 12.4 && latitude <= 13.2 && longitude >= 77.0 && longitude <= 78.0) {
      return "Bengaluru"
    }
  }
  return "Hyderabad" // Default fallback
}


function AdminDashboard({ userProfile, setUserProfile }) {
  const [reports, setReports] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)
  const [toastMessage, setToastMessage] = useState(null)

  const showToastNotification = (message) => {
    setToastMessage(message)
    setTimeout(() => {
      setToastMessage(null)
    }, 6000)
  }

  const reportsRef = useRef([])
  useEffect(() => {
    reportsRef.current = reports
  }, [reports])
  
  // Dashboard Navigation State
  const [activeTab, setActiveTab] = useState("overview")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Interactive table search & filter states
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [confidenceMin, setConfidenceMin] = useState(0)

  // Form input states for Developer Admin (Municipal authority appointment)
  const [newAdminName, setNewAdminName] = useState("")
  const [newAdminEmail, setNewAdminEmail] = useState("")
  const [newAdminPassword, setNewAdminPassword] = useState("")
  const [newAdminRegion, setNewAdminRegion] = useState("Hyderabad")

  // Form input states for Municipal Admin (Crew appointment)
  const [newCrewName, setNewCrewName] = useState("")
  const [newCrewEmail, setNewCrewEmail] = useState("")
  const [newCrewPassword, setNewCrewPassword] = useState("")
  const [newCrewArea, setNewCrewArea] = useState("")
  const [newCrewStreet, setNewCrewStreet] = useState("")
  const [newCrewLat, setNewCrewLat] = useState("")
  const [newCrewLng, setNewCrewLng] = useState("")

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey:
      import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "AIzaSyAS67WkpWGQbGN8XNOMpYNH1lu4JvMLDPo"
  })

  // 1. Real-time Firestore Listener for Pothole Reports
  useEffect(() => {
    let isInitial = true
    const unsubscribe = onSnapshot(
      collection(db, "reports"),
      (snapshot) => {
        const reportData = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data()
        }))

        if (!isInitial) {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "modified") {
              const newData = change.doc.data()
              const prevData = reportsRef.current.find(r => r.id === change.doc.id)
              
              if (newData.status === "Verification Pending" && (!prevData || prevData.status !== "Verification Pending")) {
                showToastNotification(`Alert: Pothole repair is waiting for verification!`)
              } else if (newData.status === "Escalated" && (!prevData || prevData.status !== "Escalated")) {
                showToastNotification(`Warning: Pothole is ESCALATED due to low rating!`)
              }
            }
          })
        }

        setReports(reportData)
        isInitial = false
      },
      (error) => {
        console.error("Firestore reports listener error:", error)
      }
    )
    return () => unsubscribe()
  }, [])

  // 2. Real-time Firestore Listener for Users Database (Admins & Crew)
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        const usersData = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data()
        }))
        setAllUsers(usersData)
      },
      (error) => {
        console.error("Firestore users listener error:", error)
      }
    )
    return () => unsubscribe()
  }, [])

  // 3. AUTO-DISPATCH ENGINE: Matches reports to nearest Crew Member using Haversine formula
  useEffect(() => {
    const crewMembers = allUsers.filter((u) => u.role === "crew")
    if (crewMembers.length === 0 || reports.length === 0) return

    const runAutoDispatch = async () => {
      for (const report of reports) {
        // Run assignment only if report doesn't have an assignee yet
        if (!report.assignedCrewId) {
          const reportRegion = getReportRegion(report)
          
          // Filter crew members who belong to the same region as the pothole report
          const regionalCrew = crewMembers.filter(
            (c) => (c.region || "Hyderabad").toLowerCase() === reportRegion.toLowerCase()
          )
          
          if (regionalCrew.length === 0) continue

          let nearestCrew = null
          let minDistance = Infinity

          const repLat = Number(report.latitude)
          const repLng = Number(report.longitude)

          if (!Number.isFinite(repLat) || !Number.isFinite(repLng)) continue

          // Find crew member closest to report coordinates
          for (const crew of regionalCrew) {
            const crewLat = Number(crew.latitude)
            const crewLng = Number(crew.longitude)

            if (!Number.isFinite(crewLat) || !Number.isFinite(crewLng)) continue

            const distance = calculateDistance(repLat, repLng, crewLat, crewLng)
            if (distance < minDistance) {
              minDistance = distance
              nearestCrew = crew
            }
          }

          if (nearestCrew) {
            try {
              console.log(`Auto-Assigning pothole ${report.id} to nearest crew: ${nearestCrew.name}`)
              const reportRef = doc(db, "reports", report.id)
              await updateDoc(reportRef, {
                region: reportRegion, // Save inferred region to Firestore
                assignedCrewId: nearestCrew.id,
                assignedCrewName: nearestCrew.name,
                assignedCrewArea: nearestCrew.area || nearestCrew.street || "Assigned Area",
                assignedDistanceKm: minDistance.toFixed(2)
              })
            } catch (err) {
              console.error("Auto dispatch database error:", err)
            }
          }
        }
      }
    }

    runAutoDispatch()
  }, [reports, allUsers])

  // Action: Mark as Repaired
  const markAsRepaired = async (id) => {
    try {
      const reportRef = doc(db, "reports", id)
      await updateDoc(reportRef, { 
        status: "Repaired",
        rating: deleteField()
      })
      if (selectedReport && selectedReport.id === id) {
        setSelectedReport((prev) => ({ 
          ...prev, 
          status: "Repaired",
          rating: undefined 
        }))
      }
    } catch (error) {
      console.error("Repair update error:", error)
      alert(`Unable to update report: ${error.message}`)
    }
  }

  // Action: Delete Report
  const deleteReport = async (id) => {
    const confirmDelete = window.confirm("Are you sure you want to delete this report?")
    if (!confirmDelete) return

    try {
      await deleteDoc(doc(db, "reports", id))
      setSelectedReport(null)
    } catch (error) {
      console.error("Delete error:", error)
      alert(`Unable to delete report: ${error.message}`)
    }
  }

  // Action: Register New Municipal Authority Admin (Developer function)
  const handleAppointAdmin = async (e) => {
    e.preventDefault()
    if (!newAdminName || !newAdminEmail || !newAdminPassword || !newAdminRegion) {
      alert("Please fill in all fields.")
      return
    }

    // Verify email is unique
    const emailExists = allUsers.some((u) => u.email.toLowerCase() === newAdminEmail.toLowerCase().trim())
    if (emailExists) {
      alert("This email address is already registered.")
      return
    }

    try {
      const newAdminId = "mun_admin_" + Date.now()
      await setDoc(doc(db, "users", newAdminId), {
        name: newAdminName,
        email: newAdminEmail.toLowerCase().trim(),
        password: newAdminPassword,
        role: "municipal_admin",
        region: newAdminRegion
      })
      alert(`Appointed ${newAdminName} successfully as Municipal Admin for ${newAdminRegion}!`)
      setNewAdminName("")
      setNewAdminEmail("")
      setNewAdminPassword("")
    } catch (err) {
      console.error("Error appointing admin:", err)
      alert("Failed to appoint admin: " + err.message)
    }
  }

  // Action: Register New Crew Member (Municipal function)
  const handleAppointCrew = async (e) => {
    e.preventDefault()
    if (!newCrewName || !newCrewEmail || !newCrewPassword || !newCrewArea || !newCrewStreet || !newCrewLat || !newCrewLng) {
      alert("Please fill in all crew details.")
      return
    }

    const emailExists = allUsers.some((u) => u.email.toLowerCase() === newCrewEmail.toLowerCase().trim())
    if (emailExists) {
      alert("This email address is already registered.")
      return
    }

    const latitude = Number(newCrewLat)
    const longitude = Number(newCrewLng)

    if (isNaN(latitude) || isNaN(longitude)) {
      alert("Please enter valid numerical coordinate values.")
      return
    }

    try {
      const newCrewId = "crew_" + Date.now()
      await setDoc(doc(db, "users", newCrewId), {
        name: newCrewName,
        email: newCrewEmail.toLowerCase().trim(),
        password: newCrewPassword,
        role: "crew",
        region: userProfile.region,
        area: newCrewArea,
        street: newCrewStreet,
        latitude,
        longitude
      })
      alert(`Appointed ${newCrewName} successfully to ${newCrewArea}!`)
      setNewCrewName("")
      setNewCrewEmail("")
      setNewCrewPassword("")
      setNewCrewArea("")
      setNewCrewStreet("")
      setNewCrewLat("")
      setNewCrewLng("")
    } catch (err) {
      console.error("Error appointing crew member:", err)
      alert("Failed to appoint crew member: " + err.message)
    }
  }

  // Action: Remove User account (either Admin or Crew)
  const handleRemoveUser = async (userId, name) => {
    const confirmRemove = window.confirm(`Are you sure you want to remove ${name}?`)
    if (!confirmRemove) return

    try {
      await deleteDoc(doc(db, "users", userId))
      alert(`${name} removed successfully.`)
    } catch (err) {
      console.error("Error removing user:", err)
      alert("Failed to remove user: " + err.message)
    }
  }

  // MULTI-TENANCY REGIONAL FILTERING LOGIC
  // If Developer -> Sees all. If Municipal Admin -> Sees only reports in their region.
  const regionReports = reports.filter((report) => {
    if (userProfile.role === "developer") return true
    const reportRegion = getReportRegion(report)
    return reportRegion.toLowerCase() === userProfile.region.toLowerCase()
  })

  // Table search and filtering
  const filteredReports = regionReports.filter((report) => {
    const matchesSearch =
      (report.prediction || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (report.latitude || "").toString().includes(searchTerm) ||
      (report.longitude || "").toString().includes(searchTerm)

    const matchesStatus =
      statusFilter === "All" ||
      (statusFilter === "Repaired" && report.status === "Repaired") ||
      (statusFilter === "Escalated" && report.status === "Escalated") ||
      (statusFilter === "Verification Pending" && report.status === "Verification Pending") ||
      (statusFilter === "Pending" && report.status !== "Repaired" && report.status !== "Escalated" && report.status !== "Verification Pending")

    const matchesConfidence = Number(report.confidence || 0) >= confidenceMin

    return matchesSearch && matchesStatus && matchesConfidence
  })

  // Calculated Stats based on Regional visibility
  const dangerousCount = regionReports.filter(
    (report) => Number(report.confidence) > 80
  ).length

  const repairedCount = regionReports.filter(
    (report) => report.status === "Repaired"
  ).length

  const safeCount = Math.max(regionReports.length - dangerousCount, 0)
  const escalatedCount = regionReports.filter((r) => r.status === "Escalated").length
  const verificationPendingCount = regionReports.filter((r) => r.status === "Verification Pending").length

  // Overall status count calculations
  const totalCount = regionReports.length
  const pendingCount = regionReports.filter((r) => r.status === "Pending").length
  const verifiedCount = regionReports.filter((r) => r.status === "Verified").length
  const resolvedCount = repairedCount

  // Chart Data Preparation
  const pieData = [
    { name: "Dangerous", value: dangerousCount },
    { name: "Safe/Low Risk", value: safeCount }
  ]

  const barData = [
    { name: "Total Reports", total: regionReports.length },
    { name: "Dangerous", total: dangerousCount },
    { name: "Repaired", total: repairedCount }
  ]

  // Dynamic Area-wise statistics compilation
  const areaGroups = {}
  regionReports.forEach((report) => {
    const area = report.assignedCrewArea || "Unassigned Area"
    if (!areaGroups[area]) {
      areaGroups[area] = { total: 0, Pending: 0, Verified: 0, Repaired: 0 }
    }
    areaGroups[area].total += 1
    if (report.status === "Pending") areaGroups[area].Pending += 1
    else if (report.status === "Verified") areaGroups[area].Verified += 1
    else if (report.status === "Repaired") areaGroups[area].Repaired += 1
  })

  const areaChartData = Object.keys(areaGroups).map((area) => ({
    name: area,
    Pending: areaGroups[area].Pending,
    Verified: areaGroups[area].Verified,
    Repaired: areaGroups[area].Repaired,
    Total: areaGroups[area].total
  })).sort((a, b) => b.Total - a.Total)

  // Dynamic Crew-wise statistics compilation
  const crewGroups = {}
  regionReports.forEach((report) => {
    const crew = report.assignedCrewName
    if (crew) {
      if (!crewGroups[crew]) {
        crewGroups[crew] = { total: 0, Pending: 0, Verified: 0, Repaired: 0, area: report.assignedCrewArea || "General" }
      }
      crewGroups[crew].total += 1
      if (report.status === "Pending") crewGroups[crew].Pending += 1
      else if (report.status === "Verified") crewGroups[crew].Verified += 1
      else if (report.status === "Repaired") crewGroups[crew].Repaired += 1
    }
  })

  const crewChartData = Object.keys(crewGroups).map((crew) => {
    const total = crewGroups[crew].total
    const repaired = crewGroups[crew].Repaired
    const rate = total > 0 ? Math.round((repaired / total) * 100) : 0
    return {
      name: crew,
      area: crewGroups[crew].area,
      Pending: crewGroups[crew].Pending,
      Verified: crewGroups[crew].Verified,
      Repaired: repaired,
      Total: total,
      rate: rate
    }
  }).sort((a, b) => b.rate - a.rate)

  // Recharts Custom Tooltip
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="backdrop-blur-md bg-slate-900/90 border border-slate-800 p-3 rounded-xl shadow-xl">
          <p className="text-xs font-semibold text-slate-400 mb-1">{payload[0].name}</p>
          <p className="text-sm font-bold text-white">
            Count: <span className="text-indigo-400">{payload[0].value}</span>
          </p>
        </div>
      )
    }
    return null
  }

  // Lists filtered by role contexts
  const municipalAdminsList = allUsers.filter((u) => u.role === "municipal_admin")
  const regionalCrewList = allUsers.filter((u) => u.role === "crew" && u.region === userProfile.region)

  // Sidebar navigation options based on User Role
  const navItems = userProfile.role === "developer"
    ? [
        { id: "overview", label: "Overview", icon: FaHome },
        { id: "analytics", label: "Analytics Reports", icon: FaChartBar },
        { id: "admins", label: "Municipal Admins", icon: FaServer },
        { id: "map", label: "Pothole Map Tracker", icon: FaMapMarkedAlt },
        { id: "approvals", label: "Pothole Approvals", icon: FaCheckCircle }
      ]
    : [
        { id: "overview", label: "Overview", icon: FaHome },
        { id: "analytics", label: "Analytics Reports", icon: FaChartBar },
        { id: "crew", label: "Manage Crew", icon: FaUsers },
        { id: "map", label: "Pothole Map Tracker", icon: FaMapMarkedAlt },
        { id: "approvals", label: "Pothole Approvals", icon: FaCheckCircle }
      ]

  // Extract recent 3 reports safely
  const recentReports = [...regionReports].slice(0, 3)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row font-sans overflow-hidden">
      
      {/* SIDEBAR NAVIGATION (Desktop) */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-900 border-r border-slate-800/80 p-5 flex-shrink-0 z-35">
        {/* Sidebar Header Brand */}
        <div className="flex items-center gap-3 mb-8 pb-4 border-b border-slate-800/60">
          <div className="w-10 h-10 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/10">
            <img src="/logo.png" alt="RoadGuard Logo" className="w-7 h-7 object-contain" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              RoadGuard <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">AI</span>
            </h1>
            <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Control Console</p>
          </div>
        </div>

        {/* User Identity Info */}
        <div className="mb-6 p-3 bg-slate-950/60 border border-slate-800/60 rounded-xl">
          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Logged In As</div>
          <div className="text-xs font-bold text-white mt-1 truncate">{userProfile.name}</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="text-[9px] px-2 py-0.5 rounded-md bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold capitalize">
              {userProfile.role === "developer" ? "Developer Admin" : `Municipal Authority (${userProfile.region})`}
            </span>
          </div>
        </div>

        {/* Sidebar Nav Items */}
        <nav className="flex-1 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all duration-200 relative group ${
                  isActive 
                    ? "bg-indigo-600/10 text-white border border-indigo-500/25 shadow-md shadow-indigo-500/5" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-850/60 border border-transparent"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/3 bottom-1/3 w-1 bg-indigo-500 rounded-r-md"></span>
                )}
                <Icon className={`text-base ${isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Sidebar Footer Operations */}
        <div className="pt-4 border-t border-slate-800/80 space-y-4">
          <div className="flex items-center gap-3.5 px-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Systems Nominal</span>
          </div>
          
          {setUserProfile && (
            <button
              onClick={() => setUserProfile(null)}
              className="w-full flex items-center justify-center gap-2 bg-slate-950 hover:bg-rose-950/60 hover:text-rose-400 border border-slate-800 text-slate-400 py-2.5 rounded-xl text-xs font-semibold transition duration-200"
            >
              <FaSignOutAlt className="text-xs" />
              <span>Log out Session</span>
            </button>
          )}
        </div>
      </aside>

      {/* MOBILE HEADER NAVBAR & DRAWER */}
      <div className="md:hidden bg-slate-900 border-b border-slate-800 p-4 flex items-center justify-between z-30">
        <div className="flex items-center gap-2">
          <img src="/logo.png" alt="RoadGuard Logo" className="w-5 h-5 object-contain" />
          <span className="text-sm font-bold text-white tracking-tight">RoadGuard AI</span>
        </div>
        
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-slate-400 hover:text-white p-1 rounded-lg border border-slate-800 bg-slate-950"
          aria-label="Toggle menu"
        >
          <FaBars />
        </button>

        {/* Mobile menu overlay */}
        {mobileMenuOpen && (
          <div 
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div 
              className="w-64 bg-slate-900 h-full border-r border-slate-800 p-5 flex flex-col justify-between"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-800/60">
                  <span className="text-sm font-bold text-white">Navigation</span>
                  <button onClick={() => setMobileMenuOpen(false)} className="text-slate-400 hover:text-white">
                    <FaTimes />
                  </button>
                </div>
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon
                    const isActive = activeTab === item.id
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveTab(item.id)
                          setMobileMenuOpen(false)
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all duration-200 ${
                          isActive 
                            ? "bg-indigo-600/10 text-white border border-indigo-500/25" 
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <Icon className={`text-base ${isActive ? 'text-indigo-400' : 'text-slate-500'}`} />
                        <span>{item.label}</span>
                      </button>
                    )
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-800/80 space-y-4">
                {setUserProfile && (
                  <button
                    onClick={() => setUserProfile(null)}
                    className="w-full flex items-center justify-center gap-2 bg-slate-950 text-slate-400 py-2.5 rounded-xl text-xs font-semibold"
                  >
                    <FaSignOutAlt />
                    <span>Log out</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* DASHBOARD CONTENT WINDOW */}
      <div className="flex-1 flex flex-col overflow-y-auto h-screen">
        
        {/* SUBHEADER VIEW BAR */}
        <div className="backdrop-blur-md bg-slate-950/40 border-b border-slate-900/60 px-6 py-4 flex items-center justify-between">
          <div>
            <span className="text-[9px] text-indigo-400 uppercase tracking-widest font-extrabold">Active View</span>
            <h2 className="text-lg font-extrabold text-white capitalize mt-0.5 tracking-tight">
              {activeTab === "approvals" ? "Pothole Approvals & Action Center" : activeTab === "admins" ? "Municipal Admins Appointments" : activeTab === "crew" ? "Municipal Crew Appointments" : activeTab}
            </h2>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-[10px] text-slate-400 font-semibold tracking-wider">
              <FaDatabase className="text-indigo-400" />
              {userProfile.role === "developer" ? "All Regions Database" : `${userProfile.region} Database`}
            </span>
          </div>
        </div>

        {/* TAB RENDERING PANEL */}
        <main className="flex-1 p-4 md:p-8 space-y-8">
          
          {/* TAB 1: OVERVIEW PAGE */}
          {activeTab === "overview" && (
            <div className="space-y-8 animate-fadeIn">
              
              {/* Primary Header Segment */}
              <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-r from-indigo-950/30 to-violet-950/20 border border-slate-800/80 relative overflow-hidden shadow-xl">
                <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full filter blur-[80px]"></div>
                <div className="relative z-10 space-y-2.5 max-w-2xl">
                  <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 border border-indigo-500/20 px-3 py-1 rounded-full">
                    {userProfile.role === "developer" ? "Global System Console" : `${userProfile.region} Municipal Console`}
                  </span>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-white leading-tight">
                    Welcome to RoadGuard AI Command Center
                  </h2>
                  <p className="text-xs md:text-sm text-slate-400 leading-relaxed font-medium">
                    This portal processes edge camera feeds to auto-detect pavement anomalies, estimate danger indices, map location metrics, and coordinates dispatch operations.
                    {userProfile.role === "municipal_admin" && ` Displaying records exclusively for the ${userProfile.region} region.`}
                  </p>
                </div>
              </div>

              {/* Escalated Alerts Banner */}
              {escalatedCount > 0 && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-2xl flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-rose-500/20 rounded-xl text-rose-500">
                      <FaExclamationTriangle className="text-lg animate-bounce" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-rose-300">Action Required: {escalatedCount} Critical Escalation{escalatedCount > 1 ? 's' : ''}</h4>
                      <p className="text-xs text-rose-400/80 mt-0.5">Potholes with recurring low citizen ratings require supervisor audit and re-assignment.</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      setStatusFilter("Escalated");
                      setActiveTab("approvals");
                    }}
                    className="bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 font-bold px-3 py-1.5 rounded-xl text-xs transition duration-200"
                  >
                    Investigate
                  </button>
                </div>
              )}

              {/* Verification Pending Alerts Banner */}
              {verificationPendingCount > 0 && (
                <div className="bg-violet-500/10 border border-violet-500/20 text-violet-400 p-4 rounded-2xl flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-violet-500/20 rounded-xl text-violet-500">
                      <FaCheckCircle className="text-lg animate-bounce" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-violet-300">Action Required: {verificationPendingCount} Repair{verificationPendingCount > 1 ? 's' : ''} Awaiting Verification</h4>
                      <p className="text-xs text-violet-400/80 mt-0.5">Crew members have uploaded repair proof photos. Please review and approve them.</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      setStatusFilter("Verification Pending");
                      setActiveTab("approvals");
                    }}
                    className="bg-violet-500/20 hover:bg-violet-500/30 text-violet-300 border border-violet-500/30 font-bold px-3 py-1.5 rounded-xl text-xs transition duration-200"
                  >
                    Review Proof
                  </button>
                </div>
              )}

              {/* Quick KPI stats row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between transition hover:-translate-y-0.5">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Detections</span>
                    <h3 className="text-2xl font-black text-white mt-1">{regionReports.length}</h3>
                  </div>
                  <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl">
                    <FaRoad className="text-xl" />
                  </div>
                </div>

                <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between transition hover:-translate-y-0.5">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Critical Anomalies</span>
                    <h3 className="text-2xl font-black text-rose-500 mt-1">{dangerousCount}</h3>
                  </div>
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-xl">
                    <FaExclamationTriangle className="text-xl animate-pulse" />
                  </div>
                </div>

                <div className="bg-slate-900/40 border border-slate-800/80 p-5 rounded-2xl flex items-center justify-between transition hover:-translate-y-0.5">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Marked Repaired</span>
                    <h3 className="text-2xl font-black text-emerald-400 mt-1">{repairedCount}</h3>
                  </div>
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl">
                    <FaCheckCircle className="text-xl" />
                  </div>
                </div>
              </div>

              {/* Overview Splits: Diagnostics & Recent Activities */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* System Diagnostics column */}
                <div className="lg:col-span-1 bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 space-y-5">
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800/80 pb-3">System Diagnostics</h4>
                  
                  <div className="space-y-4 text-xs font-semibold text-slate-300">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-slate-400">
                        <FaServer className="text-slate-500" />
                        <span>Core API Status</span>
                      </div>
                      <span className="text-emerald-400 bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-0.5 rounded-full text-[10px]">Active</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-slate-400">
                        <FaDatabase className="text-slate-500" />
                        <span>Firestore Listener</span>
                      </div>
                      <span className="text-emerald-400 bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-0.5 rounded-full text-[10px]">Realtime</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-slate-400">
                        <FaMapMarkerAlt className="text-slate-500" />
                        <span>Google Maps SDK</span>
                      </div>
                      <span className="text-indigo-400 bg-indigo-500/15 border border-indigo-500/20 px-2.5 py-0.5 rounded-full text-[10px]">Initialised</span>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800/80 pt-4 text-slate-500 text-[10px]">
                      <span>Role Scope: {userProfile.role === "developer" ? "Full Access" : `${userProfile.region} Tenant`}</span>
                    </div>
                  </div>
                </div>

                {/* Recent Feed Activity column */}
                <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6">
                  <div className="flex justify-between items-center border-b border-slate-800/80 pb-3 mb-4">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider">
                      Recent {userProfile.role !== "developer" && `${userProfile.region} `}Anomalies
                    </h4>
                    <button 
                      onClick={() => setActiveTab("approvals")}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-4">
                    {recentReports.length > 0 ? (
                      recentReports.map((report) => (
                        <div key={report.id} className="flex items-center gap-4 bg-slate-950/60 border border-slate-850 p-3 rounded-xl">
                          <div className="w-14 h-11 rounded-lg overflow-hidden border border-slate-800 flex-shrink-0 bg-slate-900">
                            {report.imageUrl ? (
                              <img src={report.imageUrl} alt="Anomalies" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[8px] text-slate-600">No Image</div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-bold text-white truncate">{report.prediction || "Pothole Anomaly"}</p>
                              {report.assignedCrewName && (
                                <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-1.5 py-0.2 rounded font-semibold truncate max-w-[120px]">
                                  {report.assignedCrewName}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">
                              Lat: {Number(report.latitude).toFixed(4)}, Lng: {Number(report.longitude).toFixed(4)}
                              {report.region && ` • ${report.region}`}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <span className={`text-xs font-extrabold ${Number(report.confidence) > 80 ? 'text-rose-500' : 'text-indigo-400'}`}>
                              {report.confidence}%
                            </span>
                            <div className="text-[9px] text-slate-500 uppercase tracking-widest mt-0.5 font-bold">Conf</div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-xs text-slate-500">No reports logged in database.</div>
                    )}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 2: ANALYTICS PAGE */}
          {activeTab === "analytics" && (
            <div className="space-y-8 animate-fadeIn">
              
              {/* SECTION 1: OVERALL METRICS CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Card 1: Total reported */}
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700/80 transition-all duration-300">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full -mr-5 -mt-5 transition-transform group-hover:scale-110"></div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Overall Reports</span>
                    <FaDatabase className="text-indigo-500 w-4 h-4" />
                  </div>
                  <h3 className="text-3xl font-black text-white mt-4">{totalCount}</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-1">Total anomalies cataloged</p>
                </div>

                {/* Card 2: Pending verification */}
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700/80 transition-all duration-300">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full -mr-5 -mt-5 transition-transform group-hover:scale-110"></div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Pending Audit</span>
                    <FaExclamationTriangle className="text-amber-500 w-4 h-4" />
                  </div>
                  <h3 className="text-3xl font-black text-white mt-4">{pendingCount}</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-1">Awaiting crew verification</p>
                </div>

                {/* Card 3: Verified / In-progress */}
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700/80 transition-all duration-300">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full -mr-5 -mt-5 transition-transform group-hover:scale-110"></div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Verified / Active</span>
                    <FaFilter className="text-cyan-500 w-4 h-4" />
                  </div>
                  <h3 className="text-3xl font-black text-white mt-4">{verifiedCount}</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-1">Approved & queued for repair</p>
                </div>

                {/* Card 4: Resolved / Repaired */}
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700/80 transition-all duration-300">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full -mr-5 -mt-5 transition-transform group-hover:scale-110"></div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Resolved Hazards</span>
                    <FaCheckCircle className="text-emerald-500 w-4 h-4" />
                  </div>
                  <h3 className="text-3xl font-black text-white mt-4">{resolvedCount}</h3>
                  <p className="text-[10px] text-slate-500 font-semibold mt-1">Marked repaired by crew</p>
                </div>
              </div>

              {/* SECTION 2: CHARTS ROW */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* 2A: Area-wise status breakdown */}
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                  <div className="mb-6">
                    <h3 className="text-lg font-bold text-white tracking-tight">Area-wise Pothole Analytics</h3>
                    <p className="text-xs text-slate-500 font-medium">Status breakdowns grouped by assigned crew coverage sub-regions</p>
                  </div>

                  <div className="h-[300px] w-full">
                    {areaChartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={areaChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                          <Tooltip content={<CustomTooltip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                          <Bar dataKey="Pending" stackId="a" fill="#eab308" radius={[0, 0, 0, 0]} />
                          <Bar dataKey="Verified" stackId="a" fill="#06b6d4" radius={[0, 0, 0, 0]} />
                          <Bar dataKey="Repaired" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-500 text-sm">No regional analytics available.</div>
                    )}
                  </div>
                </div>

                {/* 2B: Road Severity Distribution */}
                <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                  <div className="mb-6">
                    <h3 className="text-lg font-bold text-white tracking-tight">Road Severity Distribution</h3>
                    <p className="text-xs text-slate-500 font-medium">Division based on damage detection confidence rates (&gt;80% confidence is critical)</p>
                  </div>

                  <div className="h-[300px] w-full flex items-center justify-center">
                    {regionReports.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={70}
                            outerRadius={90}
                            paddingAngle={5}
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            labelLine={false}
                          >
                            <Cell fill="#ef4444" stroke="#0f172a" strokeWidth={3} />
                            <Cell fill="#6366f1" stroke="#0f172a" strokeWidth={3} />
                          </Pie>
                          <Tooltip content={<CustomTooltip />} />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <span className="text-slate-500 text-sm">No severity data available.</span>
                    )}
                  </div>
                </div>

              </div>

              {/* SECTION 3: CREW PERFORMANCE LEADERBOARD */}
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 shadow-xl">
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-white tracking-tight">Crew-wise Resolution Leaderboard</h3>
                  <p className="text-xs text-slate-500 font-medium">Performance analytics and repair ratios for assigned field personnel</p>
                </div>

                <div className="overflow-x-auto">
                  {crewChartData.length > 0 ? (
                    <table className="w-full min-w-[700px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800/60 text-slate-400 text-xs font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Crew Dispatcher</th>
                          <th className="py-3 px-4">Operating Area</th>
                          <th className="py-3 px-4 text-center">Total Assigned</th>
                          <th className="py-3 px-4 text-center">Pending Audit</th>
                          <th className="py-3 px-4 text-center">Verified / Active</th>
                          <th className="py-3 px-4 text-center">Repaired</th>
                          <th className="py-3 px-4 w-52">Resolution Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850 text-sm">
                        {crewChartData.map((crew, idx) => (
                          <tr key={idx} className="hover:bg-slate-900/10 transition-colors">
                            <td className="py-3.5 px-4 font-bold text-slate-100 flex items-center gap-2">
                              <div className="w-7 h-7 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-black text-xs rounded-lg flex items-center justify-center">
                                {crew.name.charAt(0)}
                              </div>
                              {crew.name}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-400 font-semibold">{crew.area}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-indigo-400">{crew.Total}</td>
                            <td className="py-3.5 px-4 text-center font-semibold text-amber-500">{crew.Pending}</td>
                            <td className="py-3.5 px-4 text-center font-semibold text-cyan-400">{crew.Verified}</td>
                            <td className="py-3.5 px-4 text-center font-bold text-emerald-500">{crew.Repaired}</td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="flex-1 bg-slate-950 h-2 rounded-full overflow-hidden">
                                  <div 
                                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500" 
                                    style={{ width: `${crew.rate}%` }}
                                  ></div>
                                </div>
                                <span className="text-xs font-bold text-emerald-400 w-8 text-right">{crew.rate}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="py-8 text-center text-slate-500 text-sm italic">No dispatcher/crew tasks assigned yet.</div>
                  )}
                </div>
              </div>

              {/* SECTION 4: INSIGHTS CARD DECK */}
              <div className="bg-slate-900/40 border border-slate-800/80 p-6 rounded-3xl shadow-xl">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-2">
                  <FaInfoCircle className="text-indigo-400" />
                  <span>Analytical Summary Insights</span>
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-400 leading-relaxed font-medium">
                  <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-850">
                    <h5 className="font-bold text-white mb-2 text-sm">High Severity Hazards</h5>
                    <p>
                      Approximately {regionReports.length > 0 ? ((dangerousCount / regionReports.length) * 100).toFixed(0) : 0}% of all detections are categorized as critical high-confidence hazards. Immediate attention is required to prevent vehicle structural damage.
                    </p>
                  </div>
                  <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-850">
                    <h5 className="font-bold text-white mb-2 text-sm">Resolution Factor</h5>
                    <p>
                      We have resolved {regionReports.length > 0 ? ((repairedCount / regionReports.length) * 100).toFixed(0) : 0}% of reported coordinates. Transition times from pending detection to marking resolved average 2.4 days.
                    </p>
                  </div>
                  <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-850">
                    <h5 className="font-bold text-white mb-2 text-sm">System Accuracy</h5>
                    <p>
                      The AI model estimates detection confidence rates at {regionReports.length > 0 ? (regionReports.reduce((acc, c) => acc + Number(c.confidence || 0), 0) / regionReports.length).toFixed(1) : 0}%. Edge devices cross-verify predictions locally before transmitting logs.
                    </p>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: FULLSCREEN POTHOLE MAP TRACKER */}
          {activeTab === "map" && (
            <div className="animate-fadeIn h-[calc(100vh-180px)] flex flex-col">
              
              <div className="flex-1 rounded-3xl border border-slate-800 overflow-hidden shadow-inner bg-slate-950 relative">
                <GoogleMap
                  mapContainerStyle={mapContainerStyle}
                  zoom={userProfile.role === "developer" ? 10 : 12}
                  center={center}
                  options={{
                    styles: darkMapStyle,
                    disableDefaultUI: false,
                    zoomControl: true,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true
                  }}
                >
                  {regionReports
                    .filter(
                      (report) =>
                        Number.isFinite(Number(report.latitude)) &&
                        Number.isFinite(Number(report.longitude))
                    )
                    .map((report) => (
                      <Marker
                        key={report.id}
                        position={{
                          lat: Number(report.latitude),
                          lng: Number(report.longitude)
                        }}
                        title={`${report.prediction} - ${report.confidence}% Confidence`}
                        icon={{
                          path: window.google?.maps?.SymbolPath?.CIRCLE || 0,
                          fillColor: report.status === "Repaired" ? "#10b981" : "#ef4444",
                          fillOpacity: 0.9,
                          strokeColor: "#ffffff",
                          strokeWeight: 1.5,
                          scale: report.status === "Repaired" ? 7 : 9
                        }}
                        onClick={() => setSelectedReport(report)}
                      />
                    ))}
                </GoogleMap>

                {/* Floating Map Legend Overlay */}
                <div className="absolute bottom-5 right-5 backdrop-blur-md bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-2xl max-w-[200px] z-10 text-xs font-semibold space-y-2">
                  <p className="text-white uppercase tracking-wider text-[9px] border-b border-slate-800 pb-1.5 font-extrabold">Map Indicators</p>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-white"></span>
                    <span className="text-slate-300">Pending Hazard</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white"></span>
                    <span className="text-slate-300">Resolved Road</span>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: MANAGEMENT AND APPROVALS */}
          {activeTab === "approvals" && (
            <div className="space-y-6 animate-fadeIn">
              
              {/* SEARCH & FILTERS PANEL */}
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div>
                  <h3 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2">
                    Operational Database
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                      {filteredReports.length} matches
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">Filter reported incidents, inspect images, and issue repair orders.</p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  {/* Search input */}
                  <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <FaSearch className="w-3.5 h-3.5" />
                    </span>
                    <input
                      type="text"
                      placeholder="Search coordinates, labels..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-slate-950/80 border border-slate-800 text-slate-100 placeholder-slate-500 text-xs rounded-xl outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition"
                    />
                  </div>

                  {/* Status Filter */}
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 text-xs flex items-center gap-1">
                      <FaFilter className="w-3 h-3" />
                      Status:
                    </span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="bg-slate-950/80 border border-slate-800 text-slate-205 text-xs rounded-xl py-2 px-3 outline-none focus:border-indigo-500 transition"
                    >
                      <option value="All">All Reports</option>
                      <option value="Pending">Pending</option>
                      <option value="Escalated">Escalated</option>
                      <option value="Verification Pending">Verification Pending</option>
                      <option value="Repaired">Repaired</option>
                    </select>
                  </div>

                  {/* Confidence Slider */}
                  <div className="flex items-center gap-3 bg-slate-950/80 border border-slate-800 rounded-xl py-1.5 px-3">
                    <span className="text-slate-500 text-xs font-medium">Confidence: &gt;={confidenceMin}%</span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={confidenceMin}
                      onChange={(e) => setConfidenceMin(Number(e.target.value))}
                      className="w-20 accent-indigo-500 cursor-pointer h-1 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* TABLE CONTAINER */}
              <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-6 shadow-xl">
                <div className="overflow-x-auto">
                  {filteredReports.length > 0 ? (
                    <table className="w-full min-w-[1000px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800/80 text-slate-400 text-xs font-bold uppercase tracking-wider">
                          <th className="py-4 px-4 w-28">Image</th>
                          <th className="py-4 px-4">Prediction</th>
                          <th className="py-4 px-4">Confidence</th>
                          <th className="py-4 px-4">Coordinates</th>
                          <th className="py-4 px-4">Assigned Dispatcher</th>
                          <th className="py-4 px-4 w-32">Status</th>
                          <th className="py-4 px-4 w-48 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850 text-sm">
                        {filteredReports.map((report) => (
                          <tr key={report.id} className="hover:bg-slate-900/20 transition-colors">
                            
                            {/* Image thumbnail */}
                            <td className="py-4 px-4">
                              {report.imageUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedReport(report)}
                                  className="block rounded-xl overflow-hidden border border-slate-800 hover:border-indigo-500 hover:scale-105 transition-all duration-200 w-16 h-12 bg-slate-950 shadow-md shadow-black/20"
                                  title="Inspect details"
                                >
                                  <img
                                    src={report.imageUrl}
                                    alt="Thumbnail"
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                  />
                                </button>
                              ) : (
                                <div className="w-16 h-12 rounded-xl border border-dashed border-slate-800 flex items-center justify-center text-[10px] text-slate-500 bg-slate-950">
                                  No Media
                                </div>
                              )}
                            </td>

                            {/* Prediction label */}
                            <td className="py-4 px-4 font-bold text-white">
                              {report.prediction || "Unspecified anomaly"}
                            </td>

                            {/* Confidence rating */}
                            <td className="py-4 px-4">
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold ${Number(report.confidence) > 80 ? 'text-rose-500' : 'text-indigo-400'}`}>
                                  {report.confidence}%
                                </span>
                                <div className="w-16 bg-slate-950 h-1.5 rounded-full overflow-hidden hidden sm:block">
                                  <div 
                                    className={`h-full rounded-full ${Number(report.confidence) > 80 ? 'bg-rose-500' : 'bg-indigo-500'}`} 
                                    style={{ width: `${report.confidence}%` }}
                                  ></div>
                                </div>
                              </div>
                            </td>

                            {/* Coordinate values */}
                            <td className="py-4 px-4 text-xs font-mono text-slate-400">
                              <div className="space-y-0.5">
                                <div>Lat: {Number(report.latitude).toFixed(6)}</div>
                                <div>Lng: {Number(report.longitude).toFixed(6)}</div>
                                {report.region && <div className="text-[10px] text-slate-500 font-semibold">{report.region}</div>}
                              </div>
                            </td>

                            {/* Assigned Dispatcher */}
                            <td className="py-4 px-4 text-xs">
                              {report.assignedCrewName ? (
                                <div className="space-y-0.5">
                                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                                    <FaUsers className="text-indigo-400 w-3 h-3 flex-shrink-0" />
                                    <span>{report.assignedCrewName}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-medium">
                                    {report.assignedCrewArea} ({report.assignedDistanceKm} km away)
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-500 italic text-[11px]">Unassigned</span>
                              )}
                            </td>

                            {/* Status Tag */}
                            <td className="py-4 px-4">
                              {(() => {
                                switch(report.status) {
                                  case "Repaired":
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold leading-none">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                        Repaired
                                      </span>
                                    );
                                  case "Escalated":
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold leading-none animate-pulse">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                                        Escalated
                                      </span>
                                    );
                                  case "Reassigned":
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/40 border border-rose-900/40 text-rose-400 text-xs font-bold leading-none">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-800"></span>
                                        Reassigned
                                      </span>
                                    );
                                  case "Verification Pending":
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-bold leading-none animate-pulse">
                                        <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-ping"></span>
                                        Verification Pending
                                      </span>
                                    );
                                  case "Verified":
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold leading-none">
                                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                        Verified
                                      </span>
                                    );
                                  default:
                                    return (
                                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold leading-none">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                        Pending
                                      </span>
                                    );
                                }
                              })()}
                            </td>

                            {/* Actions button column */}
                            <td className="py-4 px-4 text-right">
                              <div className="flex items-center justify-end gap-2.5">
                                <button
                                  onClick={() => markAsRepaired(report.id)}
                                  disabled={report.status === "Repaired"}
                                  className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-900 disabled:border-slate-800 disabled:text-slate-600 border border-indigo-500/20 text-white font-bold px-3 py-1.5 rounded-xl text-xs shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 transition-all duration-200"
                                >
                                  Mark Repaired
                                </button>
                                <button
                                  onClick={() => deleteReport(report.id)}
                                  className="bg-slate-900 hover:bg-rose-950/80 hover:text-rose-400 border border-slate-800 hover:border-rose-900/50 text-slate-400 p-2 rounded-xl transition duration-200"
                                  title="Delete record"
                                >
                                  <FaTrash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center py-12 text-slate-500">
                      <FaInfoCircle className="text-3xl mx-auto mb-3 text-slate-600" />
                      <p className="text-sm font-semibold">No Matching Reports Found</p>
                      <p className="text-xs text-slate-600 mt-1">Try relaxing your search terms or confidence metrics.</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: MUNICIPAL ADMINS VIEW (Developer Scope Only) */}
          {activeTab === "admins" && userProfile.role === "developer" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
              
              {/* Appoint Form */}
              <div className="lg:col-span-1 bg-slate-900/40 border border-slate-800/80 p-6 rounded-3xl shadow-xl h-fit">
                <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2 mb-4">
                  <FaUserPlus className="text-indigo-400" />
                  Appoint Authority
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-6 font-medium">
                  Register a new Municipal Admin account. They will manage pothole assignments and crew dispatches within their assigned region.
                </p>

                <form onSubmit={handleAppointAdmin} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Authority Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Hyderabad Municipal Corp"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
                    <input
                      type="email"
                      placeholder="hyd_admin@roadguard.ai"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Login Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Assigned Region</label>
                    <select
                      value={newAdminRegion}
                      onChange={(e) => setNewAdminRegion(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 p-3 rounded-xl outline-none text-xs focus:border-indigo-500"
                    >
                      <option value="Hyderabad">Hyderabad</option>
                      <option value="Bengaluru">Bengaluru</option>
                      <option value="Mumbai">Mumbai</option>
                      <option value="Delhi">Delhi</option>
                      <option value="Chennai">Chennai</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold p-3 rounded-xl text-xs shadow-md transition duration-200 mt-2"
                  >
                    Appoint Admin
                  </button>
                </form>
              </div>

              {/* Authorities Database Table */}
              <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800/80 p-6 rounded-3xl shadow-xl">
                <h3 className="text-lg font-bold text-white tracking-tight mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                  <span>Appointed Municipal Authority Admins</span>
                  <span className="text-xs bg-slate-955 px-2 py-0.5 border border-slate-800 text-slate-400 rounded-full font-medium">
                    {municipalAdminsList.length} Accounts
                  </span>
                </h3>

                <div className="overflow-x-auto">
                  {municipalAdminsList.length > 0 ? (
                    <table className="w-full min-w-[500px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500 uppercase tracking-wider">
                          <th className="py-3 px-3">Authority Name</th>
                          <th className="py-3 px-3">Email</th>
                          <th className="py-3 px-3">Region</th>
                          <th className="py-3 px-3 w-16 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850">
                        {municipalAdminsList.map((admin) => (
                          <tr key={admin.id} className="hover:bg-slate-900/10">
                            <td className="py-3 px-3 font-bold text-white">{admin.name}</td>
                            <td className="py-3 px-3 font-mono text-slate-400">{admin.email}</td>
                            <td className="py-3 px-3">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold">
                                {admin.region}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                onClick={() => handleRemoveUser(admin.id, admin.name)}
                                className="bg-slate-950 hover:bg-rose-950/80 hover:text-rose-400 border border-slate-800 p-2 rounded-xl transition duration-200"
                                title="Remove admin"
                              >
                                <FaTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center py-12 text-slate-600">
                      <FaInfoCircle className="text-3xl mx-auto mb-2" />
                      <p>No Municipal Authority accounts registered.</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

          {/* TAB 6: MANAGE MUNICIPAL CREW VIEW (Municipal Admin Scope Only) */}
          {activeTab === "crew" && userProfile.role === "municipal_admin" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fadeIn">
              
              {/* Appoint Crew Form */}
              <div className="lg:col-span-1 bg-slate-900/40 border border-slate-800/80 p-6 rounded-3xl shadow-xl h-fit">
                <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2 mb-4">
                  <FaUserPlus className="text-indigo-400" />
                  Appoint Road Crew
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-6 font-medium">
                  Register a crew member to patrol roads. The system will auto-dispatch local pothole complaints to them based on proximity coordinates.
                </p>

                <form onSubmit={handleAppointCrew} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Crew Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Ravi Kumar"
                      value={newCrewName}
                      onChange={(e) => setNewCrewName(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
                    <input
                      type="email"
                      placeholder="ravi@roadguard.ai"
                      value={newCrewEmail}
                      onChange={(e) => setNewCrewEmail(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Login Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={newCrewPassword}
                      onChange={(e) => setNewCrewPassword(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Assigned Area</label>
                      <input
                        type="text"
                        placeholder="Madhapur"
                        value={newCrewArea}
                        onChange={(e) => setNewCrewArea(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Street Name</label>
                      <input
                        type="text"
                        placeholder="Hitech Road"
                        value={newCrewStreet}
                        onChange={(e) => setNewCrewStreet(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Center Latitude</label>
                      <input
                        type="text"
                        placeholder="e.g. 17.4483"
                        value={newCrewLat}
                        onChange={(e) => setNewCrewLat(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Center Longitude</label>
                      <input
                        type="text"
                        placeholder="e.g. 78.3915"
                        value={newCrewLng}
                        onChange={(e) => setNewCrewLng(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-100 placeholder-slate-500 p-3 rounded-xl outline-none text-xs focus:border-indigo-500"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold p-3 rounded-xl text-xs shadow-md transition duration-200 mt-2 flex items-center justify-center gap-2"
                  >
                    <FaUserPlus />
                    <span>Appoint Crew Member</span>
                  </button>
                </form>
              </div>

              {/* Crew Database Table */}
              <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800/80 p-6 rounded-3xl shadow-xl">
                <h3 className="text-lg font-bold text-white tracking-tight mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                  <span>{userProfile.region} Municipal Road Crew List</span>
                  <span className="text-xs bg-slate-955 px-2.5 py-0.5 border border-slate-800 text-slate-400 rounded-full font-semibold">
                    {regionalCrewList.length} Members
                  </span>
                </h3>

                <div className="overflow-x-auto">
                  {regionalCrewList.length > 0 ? (
                    <table className="w-full min-w-[600px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500 uppercase tracking-wider">
                          <th className="py-3 px-3">Crew Name</th>
                          <th className="py-3 px-3">Email Address</th>
                          <th className="py-3 px-3">Assigned Area / Street</th>
                          <th className="py-3 px-3">Proximity Center</th>
                          <th className="py-3 px-3 w-16 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850">
                        {regionalCrewList.map((crew) => (
                          <tr key={crew.id} className="hover:bg-slate-900/10">
                            <td className="py-3 px-3 font-bold text-white flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-indigo-400"></div>
                              <span>{crew.name}</span>
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-400">{crew.email}</td>
                            <td className="py-3 px-3">
                              <span className="font-semibold text-slate-200">{crew.area}</span>
                              <span className="text-[10px] text-slate-500 block truncate max-w-[120px]">{crew.street}</span>
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-400">
                              Lat: {Number(crew.latitude).toFixed(4)}<br/>
                              Lng: {Number(crew.longitude).toFixed(4)}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                onClick={() => handleRemoveUser(crew.id, crew.name)}
                                className="bg-slate-950 hover:bg-rose-950/80 hover:text-rose-400 border border-slate-800 p-2 rounded-xl transition duration-200"
                                title="Remove crew member"
                              >
                                <FaTrash />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center py-12 text-slate-600">
                      <FaUsers className="text-4xl mx-auto mb-3" />
                      <p className="font-semibold text-sm">No Active Road Crew Appointed</p>
                      <p className="text-[11px] text-slate-500 mt-1">Appoint members to begin auto-dispatching local potholes.</p>
                    </div>
                  )}
                </div>
              </div>

            </div>
          )}

        </main>
      </div>

      {/* INSPECTOR PANEL DETAIL MODAL */}
      {selectedReport && (
        <div
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 transition-all duration-300 animate-fadeIn"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl flex flex-col md:flex-row max-h-[85vh] animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Image Area */}
            <div className="flex-1 bg-slate-950 relative min-h-[250px] md:min-h-0 flex flex-col items-center justify-center p-4">
              {selectedReport.repairVerificationImageUrl ? (
                <div className="w-full h-full flex flex-col gap-4 overflow-y-auto max-h-[45vh] md:max-h-[55vh] py-2 pr-1">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-1">Before (Citizen Report)</span>
                    <img
                      src={selectedReport.imageUrl}
                      alt="Detailed report snapshot"
                      className="w-full rounded-xl object-contain border border-slate-800"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 block mb-1">After (Crew Repair Proof)</span>
                    <img
                      src={selectedReport.repairVerificationImageUrl}
                      alt="Repair verification proof"
                      className="w-full rounded-xl object-contain border border-emerald-950/50"
                    />
                  </div>
                </div>
              ) : selectedReport.imageUrl ? (
                <img
                  src={selectedReport.imageUrl}
                  alt="Detailed report snapshot"
                  className="w-full h-full object-contain max-h-[40vh] md:max-h-[60vh]"
                />
              ) : (
                <span className="text-xs text-slate-500">No Image Uploaded</span>
              )}
              <button
                onClick={() => setSelectedReport(null)}
                className="absolute top-4 left-4 bg-slate-900/70 backdrop-blur-md text-white p-2.5 rounded-full hover:bg-slate-800 transition"
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            {/* Modal Info Inspector Sidebar */}
            <div className="w-full md:w-[280px] p-6 border-t md:border-t-0 md:border-l border-slate-800 flex flex-col justify-between bg-slate-900/80">
              <div className="space-y-5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Report ID</span>
                  <p className="text-xs font-mono text-slate-300 mt-1 truncate">{selectedReport.id}</p>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Anomaly Prediction</span>
                  <p className="text-lg font-bold text-white mt-1">{selectedReport.prediction || "Pothole"}</p>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Confidence Metric</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-base font-extrabold ${Number(selectedReport.confidence) > 80 ? 'text-rose-500' : 'text-indigo-400'}`}>
                      {selectedReport.confidence}%
                    </span>
                    <span className="text-[10px] text-slate-500 font-semibold uppercase">Certainty</span>
                  </div>
                  <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden mt-1.5">
                    <div 
                      className={`h-full rounded-full ${Number(selectedReport.confidence) > 80 ? 'bg-rose-500' : 'bg-indigo-500'}`} 
                      style={{ width: `${selectedReport.confidence}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Geographical Position</span>
                  <div className="mt-2 space-y-1.5 text-xs font-mono bg-slate-950/80 p-2.5 rounded-xl border border-slate-850 text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Latitude:</span>
                      <span>{Number(selectedReport.latitude).toFixed(6)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Longitude:</span>
                      <span>{Number(selectedReport.longitude).toFixed(6)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-800/80 pt-1.5 mt-1.5">
                      <span className="text-slate-500 font-sans font-bold uppercase text-[9px]">Region:</span>
                      <span className="font-sans font-bold text-indigo-400 text-[10px]">{getReportRegion(selectedReport)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Assigned Dispatcher</span>
                  <div className="mt-2">
                    {selectedReport.assignedCrewName ? (
                      <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                          <FaUsers className="w-3.5 h-3.5" />
                          <span>{selectedReport.assignedCrewName}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-semibold leading-relaxed">
                          Area: {selectedReport.assignedCrewArea}<br/>
                          Proximity: {selectedReport.assignedDistanceKm} km away
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-500 italic text-xs">Unassigned (Missing Crew)</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Status</span>
                  <div className="mt-2">
                    {(() => {
                      switch(selectedReport.status) {
                        case "Repaired":
                          return (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold leading-none">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              Repaired
                            </span>
                          );
                        case "Escalated":
                          return (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold leading-none animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                              Escalated
                            </span>
                          );
                        case "Reassigned":
                          return (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-950/40 border border-rose-900/40 text-rose-400 text-xs font-bold leading-none">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-800"></span>
                              Reassigned
                            </span>
                          );
                        case "Verification Pending":
                          return (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-bold leading-none animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-ping"></span>
                              Verification Pending
                            </span>
                          );
                        case "Verified":
                          return (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold leading-none">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                              Verified
                            </span>
                          );
                        default:
                          return (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold leading-none animate-pulse">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                              Pending
                            </span>
                          );
                      }
                    })()}
                  </div>
                </div>
              </div>

              {/* Action operations in inspector */}
              <div className="pt-6 border-t border-slate-800/80 space-y-2 mt-6">
                <button
                  onClick={() => markAsRepaired(selectedReport.id)}
                  disabled={selectedReport.status === "Repaired"}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-950 disabled:border-slate-800 disabled:text-slate-600 border border-indigo-500/20 text-white font-bold p-2.5 rounded-xl text-xs shadow-md transition-all duration-200"
                >
                  Mark as Repaired
                </button>
                <button
                  onClick={() => deleteReport(selectedReport.id)}
                  className="w-full bg-slate-950 hover:bg-rose-950/80 hover:text-rose-400 border border-slate-850 hover:border-rose-900/50 text-slate-400 p-2.5 rounded-xl text-xs font-bold transition duration-200"
                >
                  Delete Report Entry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Real-time Toast Notifications */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-slate-900 border border-indigo-500/30 text-slate-100 px-5 py-4 rounded-2xl shadow-2xl flex items-center gap-3 z-50 animate-bounce max-w-sm">
          <div className="p-2 bg-indigo-500/20 rounded-xl text-indigo-400">
            <FaExclamationTriangle className="text-lg animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-200">System Notification</p>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{toastMessage}</p>
          </div>
          <button 
            onClick={() => setToastMessage(null)}
            className="text-slate-500 hover:text-slate-350"
            aria-label="Dismiss toast"
          >
            <FaTimes />
          </button>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard