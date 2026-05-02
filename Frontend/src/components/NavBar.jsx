import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import NotificationIcon from "../assets/Images/NavIcons/Notification.svg";
import AddEmployee from "../assets/Images/NavIcons/addEmployee.webp";
import RegisterPage from "../components/EmployeeRegister";
import ProfilePage from "../components/Profile";
import NotificationsModal from "../components/Notification/NotificationsModal";
import Budgetary from "../assets/Images/NotifiIcons/Budgetary.webp";
import Invoice from "../assets/Images/NotifiIcons/Invoice.webp";
import Purchase_Order from "../assets/Images/NotifiIcons/Purchase.webp";
import Quotation from "../assets/Images/NotifiIcons/Quotation.webp";
import ROI from "../assets/Images/NotifiIcons/Investor.webp";
import socketManager from "../utils/SocketManager";
import ApprovalsManagementModal from "../components/Notification/ApprovalsManagementModal";
import { ClipboardCheck } from "lucide-react";

export default function NavBar({ type }) {
  const [user, setUser] = useState(null);
  const [openRegister, setOpenRegister] = useState(false);
  const [openProfile, setOpenProfile] = useState(false);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openApprovalsModal, setOpenApprovalsModal] = useState(false);
  const notificationRef = useRef(null);

  const storedUser =
    localStorage.getItem("user") || sessionStorage.getItem("user");

  useEffect(() => {
    const storedUserData =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    if (storedUserData) {
      setUser(JSON.parse(storedUserData));
    }
  }, []);

  const userRole = user?.role || "";

  useEffect(() => {
    if (!user?.id) return;

    const socket = socketManager.getSocket();

    socket.emit("register_user", { userId: user.id, role: user.role });
    socket.emit("register", user.id);

    const handleNewNotification = (newNotification) => {
      const notificationWithIcon = {
        ...newNotification,
        icon: getNotificationIcon(newNotification.subType),
      };

      setNotifications((prevNotifications) => {
        const existingIndex = prevNotifications.findIndex(
          (n) => n.id === notificationWithIcon.id
        );

        if (existingIndex !== -1) {
          const updatedNotifications = [...prevNotifications];
          updatedNotifications[existingIndex] = {
            ...updatedNotifications[existingIndex],
            ...notificationWithIcon,
          };
          return updatedNotifications;
        } else {
          return [notificationWithIcon, ...prevNotifications];
        }
      });
    };

    socket.on("new_notification", handleNewNotification);

    return () => {
      socket.off("new_notification", handleNewNotification);
    };
  }, [user?.id, user?.role]);

  const getNotificationIcon = (type) => {
    const icons = {
      "Po (Purchase Order)": Purchase_Order,
      Invoice,
      Quotation,
      Budgetary,
      ROI,
    };
    return icons[type] || "🔔";
  };

  const getStatusType = (status) => {
    if (!status) return "Requested";
    const s = status.toLowerCase();
    if (["accepted", "approved"].includes(s)) return "Approved";
    if (["denied", "rejected"].includes(s)) return "Rejected";
    return "Requested";
  };

  const isUnread = (notification, role, currentUserId) => {
  const roleLower = role?.toLowerCase();

  if (notification.subType === 'ROI') {
    return notification.unread === true;
  }

  if (roleLower === "super admin") {
    const statusLower = (notification.status || "requested").toLowerCase();
    return statusLower === "requested";
  }

  if (Array.isArray(notification.notificationFlag)) {
    const userFlag = notification.notificationFlag.find(
      (nf) => nf.employeeId === currentUserId
    );
    return userFlag?.flag === true;
  }

  return false;
};


  const shouldShowNotification = (notification, role, currentUserId) => {
    if (!role) return false;
    const roleLower = role.toLowerCase();

    if (roleLower === "super admin") return true;

    if (roleLower === "admin") {
      const isOwner = notification.employeeId === currentUserId;
      const hasAccess =
        Array.isArray(notification.accessGrantedTo) &&
        notification.accessGrantedTo.some(
          (emp) => emp.employeeId === currentUserId
        );

      return isOwner || hasAccess;
    }

    if (roleLower === "employee" && notification.subType === "ROI")
      return false;

    if (roleLower === "employee") {
      const isOwner = notification.employeeId === currentUserId;
      return isOwner;
    }

    return false;
  };

  const shouldIncludeNotification = (notification, role) => {
    const roleLower = role.toLowerCase();
    const status = (notification.status || "").toLowerCase();

    if (roleLower === "super admin") return true;
    if (status === "requested") return false;
    return true;
  };

  const fetchNotifications = useCallback(async () => {
  if (!userRole || !user?.id) return;
  setLoading(true);
  try {
    const [budgetaryResponse, projectDataResponse, roiResponse, overdueResponse] =
      await Promise.all([
        fetch(`${import.meta.env.VITE_API_BASE_URL}/client_Budgetary`),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/projects`),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/roiNotifications`),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/overdueProjects`), 
      ]);

    if (!budgetaryResponse.ok) throw new Error(`HTTP error!`);

    const budgetaryData = await budgetaryResponse.json();

    const projectClientMap = new Map();
    if (projectDataResponse.ok) {
      const projectApiResponse = await projectDataResponse.json();
      const projects = projectApiResponse.data || projectApiResponse;

      if (Array.isArray(projects)) {
        projects.forEach((project) => {
          if (project.clientId && project._id) {
            projectClientMap.set(project._id, project.clientId);
          }
        });
      } else {
        console.error(
          "Failed to process project list: Expected an array but got",
          projects
        );
      }
    } else {
      console.error("Failed to fetch project list for mapping");
    }

    // ✅ Parse ROI notifications
    let roiNotifications = { pending: [], updated: [] };
    if (roiResponse.ok) {
      const roiData = await roiResponse.json();
      roiNotifications = roiData.data || { pending: [], updated: [] };
    } else {
      console.error("Failed to fetch ROI notifications");
    }

    // ✅ Parse Overdue Projects

    const allNotifications = [];
    const clients = Array.isArray(budgetaryData)
      ? budgetaryData
      : budgetaryData
      ? [budgetaryData]
      : [];

    const clientAccessCache = new Map();

    for (const clientData of clients) {
      const clientId = clientData.clientId || clientData._id;
      let accessGrantedTo = [];
      let clientOwnerId = clientData.employeeId;

      try {
        const notiResponse = await fetch(
          `${
            import.meta.env.VITE_API_BASE_URL
          }/notification/client/${clientId}`
        );
        if (notiResponse.ok) {
          const data = await notiResponse.json();
          const initiateData = data.data || data;

          if (initiateData) {
            accessGrantedTo = initiateData.accessGrantedTo || [];
            clientOwnerId = initiateData.employeeID || clientData.employeeId;

            clientAccessCache.set(clientId, {
              accessGrantedTo,
              clientOwnerId,
            });
          }
        }
      } catch (e) {
        console.error(
          "Failed to fetch initiate data for client:",
          clientId,
          e
        );
      }

      // --- Budgetary Notifications ---
      if (clientData.CostEntries?.history?.length) {
        clientData.CostEntries.history.forEach((entry, index) => {
          const notificationData = {
            ...entry,
            employeeId: clientOwnerId,
            accessGrantedTo,
          };

          if (
            shouldShowNotification(notificationData, userRole, user.id) &&
            shouldIncludeNotification(entry, userRole)
          ) {
            allNotifications.push({
              id: `budgetary_${clientId}_${index}`,
              historyIndex: index,
              icon: getNotificationIcon("Budgetary"),
              type: "Activity",
              subType: "Budgetary",
              budgetarySubType: getStatusType(entry.status),
              activitySubType: getStatusType(entry.status),
              unread: isUnread(notificationData, userRole, user.id),
              notificationFlag: entry.notificationFlag || [],
              items: entry.items || [],
              costType: entry.costType,
              status: entry.status,
              remarks: entry.remarks || "",
              createdAt: entry.createdAt,
              updatedAt: entry.updatedAt,
              clientId,
              employeeId: clientOwnerId,
              accessGrantedTo,
              historyId: entry._id,
            });
          }
        });
      }

      // --- PO / Invoice / Quotation Notifications ---
      const docTypes = {
        po: "Po (Purchase Order)",
        invoice: "Invoice",
        quotation: "Quotation",
      };

      Object.keys(docTypes).forEach((docKey) => {
        if (clientData.Documents?.[docKey]?.history?.length) {
          clientData.Documents[docKey].history.forEach((entry, index) => {
            const notificationData = {
              ...entry,
              employeeId: clientOwnerId,
              accessGrantedTo,
            };

            if (
              shouldShowNotification(notificationData, userRole, user.id) &&
              shouldIncludeNotification(entry, userRole)
            ) {
              allNotifications.push({
                id: `${docKey}_${clientId}_${index}`,
                historyIndex: index,
                icon: getNotificationIcon(docTypes[docKey]),
                type: "Activity",
                subType: docTypes[docKey],
                activitySubType: getStatusType(entry.status),
                unread: isUnread(notificationData, userRole, user.id),
                notificationFlag: entry.notificationFlag || [],
                documentPath: entry.path,
                filename: entry.filename,
                status: entry.status,
                remarks: entry.remarks || "",
                createdAt: entry.createdAt,
                updatedAt: entry.updatedAt,
                clientId,
                employeeId: clientOwnerId,
                accessGrantedTo,
                historyId: entry._id,
              });
            }
          });
        }
      });
    }



const roleLower = userRole.toLowerCase();

// Add pending ROI notifications
roiNotifications.pending.forEach((roi, index) => {
  // ✅ Check if user has access
  let hasAccess = false;
  
  if (roleLower === "super admin") {
    // Super admin sees ALL ROI notifications
    hasAccess = true;
  } else if (roleLower === "admin") {
    // Admin only sees ROI they have access to
    hasAccess = 
      roi.employeeId === user.id || 
      roi.employees?.includes(user.id) ||
      roi.accessGrantedTo?.some(access => access.employeeId === user.id);
  } else {
    // Employees also need access check
    hasAccess = 
      roi.employeeId === user.id || 
      roi.employees?.includes(user.id) ||
      roi.accessGrantedTo?.some(access => access.employeeId === user.id);
  }

  

  if (hasAccess) {
    const roiNotification = {
      ...roi,
      icon: getNotificationIcon('ROI'),
      unread: true, // ✅ Explicitly set to true for pending
    };
    allNotifications.push(roiNotification);
  }
});

// Add updated ROI notifications
roiNotifications.updated.forEach((roi, index) => {
  // ✅ Check if user has access
  let hasAccess = false;
  
  if (roleLower === "super admin") {
    // Super admin sees ALL ROI notifications
    hasAccess = true;
  } else if (roleLower === "admin") {
    // Admin only sees ROI they have access to
    hasAccess = 
      roi.employeeId === user.id || 
      roi.employees?.includes(user.id) ||
      roi.accessGrantedTo?.some(access => access.employeeId === user.id);
  } else {
    // Employees also need access check
    hasAccess = 
      roi.employeeId === user.id || 
      roi.employees?.includes(user.id) ||
      roi.accessGrantedTo?.some(access => access.employeeId === user.id);
  }



  if (hasAccess) {
    const roiNotification = {
      ...roi,
      icon: getNotificationIcon('ROI'),
      unread: roi.unread === true,
    };
    allNotifications.push(roiNotification);
  }
});


let overdueProjects = [];
try {
  const overdueResponse = await fetch(
    `${import.meta.env.VITE_API_BASE_URL}/overdueProjects`
  );
  
  if (overdueResponse.ok) {
    const overdueData = await overdueResponse.json();
    overdueProjects = overdueData.data || overdueData || [];

  } else {
    console.error("Failed to fetch overdue projects");
  }
} catch (error) {
  console.error("Error fetching overdue projects:", error);
}

// Process overdue projects and add to notifications
overdueProjects.forEach((project, index) => {
  // ✅ Check if user has access
  let hasAccess = false;
  
  if (roleLower === "super admin") {
    hasAccess = true;
  } else if (roleLower === "admin") {
    hasAccess =
      project.employeeId === user.id ||
      project.employees?.includes(user.id) ||
      project.accessGrantedTo?.some((access) => access.employeeId === user.id);
  } else {
    hasAccess =
      project.employeeId === user.id ||
      project.employees?.includes(user.id);
  }


  if (hasAccess) {
    const overdueNotification = {
      ...project,
      icon: getNotificationIcon('ROI'), // Using ROI icon for overdue projects
      unread: true, // All overdue projects are unread
    };
    
    allNotifications.push(overdueNotification);
  }
});


    // Sort by newest
    allNotifications.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    
    setNotifications(allNotifications);
    
    // ✅ Debug unread count
    const roiUnread = allNotifications.filter(n => n.subType === 'ROI' && n.unread === true);
    
  } catch (error) {
    console.error("Error fetching notifications:", error);
    setNotifications([]);
  } finally {
    setLoading(false);
  }
}, [userRole, user?.id]);


  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

const unreadCount = useMemo(() => {
  if (!user || !userRole) return 0;
  
  const accessible = notifications.filter((n) =>
    shouldShowNotification(n, userRole, user.id)
  );
  
  const roleLower = userRole.toLowerCase();
  
  
  const unreadFiltered = accessible.filter((n) => {
    if (n.subType === "ROI") {
      if (n.roiSubType === "Pending") {
        // Pending: Always count (all pending are "unread")
        return true;
      } else if (n.roiSubType === "Updated") {
        if (roleLower === "admin") {
          return false;
        }
        
        const shouldCount = n.unread === true;
        return shouldCount;
      }
    }

    // Check the unread flag
    return n.unread === true;
  });


  return unreadFiltered.length;
}, [notifications, user, userRole]);

const requestedItems = useMemo(() => {
  const activityTypes = ["Budgetary", "Po (Purchase Order)", "Invoice", "Quotation"];
  return notifications.filter(n => {
    const status = (n.budgetarySubType || n.activitySubType || n.status || "").toLowerCase();
    const subType = n.subType || "";
    
    // Only include core activity types as requested
    return status === "requested" && activityTypes.includes(subType);
  });
}, [notifications]);

const requestedCount = requestedItems.length;

const superAdminNotifications = useMemo(() => {
  if (userRole?.toLowerCase() === "super admin") {
    return requestedItems;
  }
  return notifications;
}, [notifications, userRole, requestedItems]);




  const handleNotificationStatusUpdate = useCallback(
    (notificationId, newStatus) => {
      setNotifications((prev) =>
        prev.map((n) => {
          if (n.id === notificationId) {
            const updatedNotification = {
              ...n,
              status: newStatus,
              budgetarySubType: getStatusType(newStatus),
              activitySubType: getStatusType(newStatus),
            };
            updatedNotification.unread = isUnread(
              updatedNotification,
              userRole,
              user.id
            );
            return updatedNotification;
          }
          return n;
        })
      );
    },
    [userRole, user?.id]
  );

  const handleAdminMarkAsRead = useCallback(
  async (notificationId) => {
    const notification = notifications.find(n => n.id === notificationId);
    
    // ✅ Handle ROI Updated notifications
    if (notification?.subType === 'ROI' && notification?.roiSubType === 'Updated') {
      const isSuperAdmin = userRole?.toLowerCase() === 'super admin';
      
      if (isSuperAdmin) {
        // ✅ Super Admin: Mark as read in DB
        try {
       
          const response = await fetch(
            `${import.meta.env.VITE_API_BASE_URL}/roiNotifications/mark-read`,
            {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                projectId: notification.projectId,
                historyId: notification.historyId,
              }),
            }
          );

          if (response.ok) {
            // Update local state
            setNotifications((prev) =>
              prev.map((n) =>
                n.id === notificationId ? { ...n, unread: false } : n
              )
            );
          } else {
            const errorData = await response.json();
            console.error('Failed to mark ROI as read in DB:', errorData);
          }
        } catch (error) {
          console.error('Error marking ROI notification as read:', error);
        }
      } else {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, unread: false } : n
          )
        );
      }
      return;
    }

    // ✅ Handle other notification types (Budgetary, PO, Invoice, Quotation)
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id === notificationId) {
          if (Array.isArray(n.notificationFlag)) {
            const updatedFlags = n.notificationFlag.map((nf) =>
              nf.employeeId === user.id ? { ...nf, flag: false } : nf
            );

            const userFlagExists = n.notificationFlag.some(
              (nf) => nf.employeeId === user.id
            );
            if (!userFlagExists && user.id) {
              updatedFlags.push({ employeeId: user.id, flag: false });
            }

            return { ...n, notificationFlag: updatedFlags, unread: false };
          }
        }
        return n;
      })
    );
  },
  [user?.id, notifications, userRole]
);




  const handleRegister = () => setOpenRegister((prev) => !prev);
  const handleProfile = () => setOpenProfile((prev) => !prev);
  const handleNotifications = () => setOpenNotifications((prev) => !prev);
  const handleApprovalsModal = () => setOpenApprovalsModal((prev) => !prev);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setOpenNotifications(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  if (openRegister) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm py-6 px-2 ">
        <div className="rounded-xl w-[85%] h-[95%] shadow-xl flex flex-col items-center bg-[#e9effc] relative overflow-hidden">
          <RegisterPage onclose={handleRegister} />
        </div>
      </div>
    );
  }

  if (openProfile) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm py-6 px-2 ">
        <div className="rounded-xl w-[85%] h-[95%] shadow-xl flex flex-col items-center bg-[#e9effc] relative overflow-hidden">
          <ProfilePage onclose={handleProfile} />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={`sticky top-0 p-[0.3vw] z-48 min-h-[8%] max-h-[8%]`}>
        <div className="flex justify-between items-start">
          <h1 className="text-[1.3vw] font-medium text-gray-900">{type}</h1>

          <div className={`flex gap-[0.8vw] items-center`}>
            <div className="flex items-center space-x-3 bg-white border border-gray-300 rounded-full px-[0.4vw] py-[0.33vw] hover:shadow-md hover:border-gray-400 transition-all duration-200">
              <div className="relative" ref={notificationRef} title="Notification">
                <img
                  src={NotificationIcon}
                  alt="Notification"
                  className="w-[1.7vw] h-[1.7vw] rounded-full cursor-pointer hover:scale-110 transition-transform duration-200"
                  title="Notifications"
                  onClick={handleNotifications}
                />

                {unreadCount > 0 && (
                  <span className="absolute -top-[0.4vw] -right-[0.4vw] flex items-center justify-center h-[1.2vw] min-w-[1.2vw] px-[0.2vw] bg-red-500 text-white text-[0.65vw] font-bold rounded-full leading-none pointer-events-none">
                    {unreadCount}
                  </span>
                )}

                {openNotifications && (
                  <NotificationsModal
                    onClose={() => setOpenNotifications(false)}
                    notifications={superAdminNotifications}
                    userRole={userRole}
                    user={user}
                    onStatusUpdate={handleNotificationStatusUpdate}
                    onAdminMarkAsRead={handleAdminMarkAsRead}
                    onRefresh={fetchNotifications}
                    loading={loading}
                    onlyShowRequested={userRole?.toLowerCase() === "super admin"}
                  />
                )}
              </div>

              {userRole?.toLowerCase() === "super admin" && (
                <div className="relative" title="Approvals & Rejections">
                  <div 
                    onClick={handleApprovalsModal}
                    className="p-[0.35vw] rounded-full hover:bg-gray-100 cursor-pointer transition-colors relative"
                  >
                    <ClipboardCheck size="1.6vw" className="text-blue-600" />
                    {requestedCount > 0 && (
                      <span className="absolute -top-[0.2vw] -right-[0.2vw] flex items-center justify-center h-[1.1vw] min-w-[1.1vw] px-[0.2vw] bg-blue-600 text-white text-[0.6vw] font-bold rounded-full leading-none pointer-events-none shadow-sm">
                        {requestedCount}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {userRole !== "Employee" && (
                <img
                  src={AddEmployee}
                  title="Add Employee"
                  alt=""
                  className="w-[1.7vw] h-[1.7vw] cursor-pointer border border-gray-500 hover:scale-110 transition-transform duration-200 rounded-full p-[0.3vw]"
                  onClick={handleRegister}
                />
              )}

              {(() => {
                const user = storedUser ? JSON.parse(storedUser) : null;
                const hasProfile = user?.profile;
                return (
                  <div className="relative w-[1.7vw] h-[1.7vw] cursor-pointer hover:scale-110 transition-transform duration-200" title="Profile">
                    {hasProfile && (
                      <img
                        src={import.meta.env.VITE_API_BASE_URL + user.profile}
                        alt={user.name}
                        className="w-full h-full rounded-full object-cover shadow-sm"
                        onClick={() => handleProfile()}
                        onError={(e) => {
                          e.target.style.display = "none";
                          e.target.nextSibling.classList.remove("hidden");
                        }}
                      />
                    )}

                    <div
                      className={`absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw] ${
                        hasProfile ? "hidden" : ""
                      }`}
                      onClick={() => handleProfile()}
                    >
                      {user?.name?.[0]?.toUpperCase() || "?"}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {openApprovalsModal && (
        <ApprovalsManagementModal
          onClose={() => setOpenApprovalsModal(false)}
          notifications={notifications}
          onStatusUpdate={handleNotificationStatusUpdate}
          onAdminMarkAsRead={handleAdminMarkAsRead}
          userRole={userRole}
          user={user}
        />
      )}
    </>
  );
}
