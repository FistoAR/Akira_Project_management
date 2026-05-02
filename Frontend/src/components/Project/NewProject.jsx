import { useState, useEffect, useRef } from "react";
import { IoIosArrowDown } from "react-icons/io";
import { Shield, X } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useNotification } from "../NotificationContext";
import PreviewModal from "./PreviewModal";
import { useConfirm } from "../ConfirmContext";
import namer from "color-namer";

export default function NewProject() {
  const { notify } = useNotification();
  const confirm = useConfirm();

  const navigate = useNavigate();
  const location = useLocation();
  const colorPickerRef = useRef(null);
  const colorPopupContentRef = useRef(null);

  const [employeeID, setEmployeeID] = useState(null);
  const [employeeRole, setEmployeeRole] = useState(null);

  const [previewFile, setPreviewFile] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [projectId, setProjectId] = useState(null);

  useEffect(() => {
    if (location.state?.isEditMode && location.state?.projectId) {
      setIsEditMode(true);
      setProjectId(location.state.projectId);
    }
  }, [location.state]);

  const getColorName = (hex) => namer(hex).ntc[0].name;

  const [teamHeads, setTeamHeads] = useState([]);
  const [projectsData, setProjectsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [selectedColor, setSelectedColor] = useState("");
  const [colorName, setColorName] = useState("");
  const [showColorPopup, setShowColorPopup] = useState(false);
  const [colorCodes, setColorCodes] = useState([]);
  const [showColorWarning, setShowColorWarning] = useState(false);
  const [showReasonModal, setShowReasonModal] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [statusReason, setStatusReason] = useState("");

  const [accessModal, setAccessModal] = useState({
    visible: false,
    currentAccess: [],
    creator: null,
    showTransferSelection: false,
  });

  const [formData, setFormData] = useState({
    clientId: "",
    companyName: "",
    employeeID: employeeID,
    projectName: "",
    priority: "",
    projectCategory: "",
    startDate: "",
    endDate: "",
    colorCode: null,
    projectDescription: "",
    contactPerson: "",
    phoneNumber: "",
    emailId: "",
    documents: [],
    accessGrantedTo: [],
    projectType: "sequential",
    teamHead: "",
    creator: null,
    status: "In Progress",
    statusHistory: [],
    pendingStatusReason: "",
  });

  const [originalStatus, setOriginalStatus] = useState(null);

  useEffect(() => {
    if (isEditMode && projectId) {
      fetchProjectData();
    }
  }, [isEditMode, projectId]);

  const fetchProjectData = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/projects/${projectId}`,
      );
      const result = await response.json();

      if (result.success) {
        const project = result.data;
        setFormData({
          clientId: project.clientId,
          companyName: project.companyName,
          employeeID: project.employeeID,
          projectName: project.projectName,
          priority: project.priority,
          projectCategory: project.projectCategory,
          startDate: project.startDate,
          endDate: project.endDate,
          colorCode: project.colorCode,
          projectDescription: project.projectDescription,
          contactPerson: project.contactPerson[0].contactPerson,
          phoneNumber: project.contactPerson[0].contactNumber,
          emailId: project.contactPerson[0].emailId,
          documents: project.documents || [],
          accessGrantedTo: project.accessGrantedTo || [],
          teamHead: project.creator || "",
          creator: project.creator,
          projectType: project.projectType,
          status: project.status || "In Progress",
          statusHistory: project.statusHistory || [],
          pendingStatusReason: "",
        });

        setOriginalStatus(project.status || "In Progress");

        if (project.colorCode) {
          setSelectedColor(project.colorCode.code);
          setColorName(project.colorCode.name);
        }

        setTeamHeads(result.data.teamHead || []);
      }
    } catch (error) {
      console.error("Error fetching project:", error);
      notify({
        title: "Error",
        message: "Failed to load project data",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        colorPopupContentRef.current &&
        !colorPopupContentRef.current.contains(event.target)
      ) {
        setShowColorPopup(false);
      }
    };

    if (showColorPopup) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showColorPopup]);

  const [projectMapping, setProjectMapping] = useState("Both");
  useEffect(() => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (storedUser) {
      const user = JSON.parse(storedUser);
      setEmployeeID(user.id);
      setEmployeeRole(user.role);

      let initialProjectType = "sequential";
      if (user.projectTypeMapping && user.projectTypeMapping !== "Both") {
        setProjectMapping(user.projectTypeMapping);
        initialProjectType = user.projectTypeMapping.toLowerCase();
      } else {
        setProjectMapping("Both");
      }

      setFormData((prev) => ({
        ...prev,
        employeeID: user.id,
        projectType: initialProjectType,
      }));

      if (!isEditMode) {
        const fetchProjectsData = async () => {
          try {
            setLoading(true);
            const response = await fetch(
              `${import.meta.env.VITE_API_BASE_URL}/NewProjectDetails/${
                user.id
              }?role=${user.role}`,
            );
            const result = await response.json();
            if (result.status === "success") {
              setProjectsData(result.data);
              setTeamHeads(result.teamHead);
              const formatted = result.colorCode.map((item) => ({
                projectName: item.projectName,
                colorCode: item.colorCode.code,
              }));

              setColorCodes(formatted);
            }
          } catch (error) {
            console.error("Error fetching projects:", error);
          } finally {
            setLoading(false);
          }
        };

        fetchProjectsData();
      }
    }
  }, [isEditMode]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        colorPickerRef.current &&
        !colorPickerRef.current.contains(event.target)
      ) {
        setShowColorPicker(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleProjectSelect = (selectedClientId) => {
    const clientId = projectsData.find(
      (project) => project.clientId === selectedClientId,
    );

    if (clientId) {
      const primaryContact = clientId.contactPersons[0] || {};

      setFormData((prev) => ({
        ...prev,
        clientId: selectedClientId,
        companyName: clientId.companyName,
        projectName: clientId.projectName,
        projectCategory: clientId.projectCategory || "",
        startDate: clientId.startDate || "",
        endDate: clientId.endDate || "",
        projectDescription: clientId.description || "",
        contactPerson: primaryContact.contactPerson || "",
        phoneNumber: primaryContact.contactNumber || "",
        emailId: primaryContact.emailId || "",
        contactPersonID: primaryContact._id,
        documents: clientId.documents || [],
        priority: "",
        teamHead: "",
      }));
      setSelectedColor("");
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const checkColorExists = async (colorCode) => {
    try {
      const response = await fetch(
        `${
          import.meta.env.VITE_API_BASE_URL
        }/NewProjectDetails?color=${encodeURIComponent(colorCode)}`,
      );
      const result = await response.json();

      if (
        isEditMode &&
        result.exists &&
        result.projectName === formData.projectName
      ) {
        return { exists: false, projectName: null };
      }

      return result || false;
    } catch (error) {
      console.error("Error checking color:", error);
      return false;
    }
  };

  const handleColorChange = async (color) => {
    if (!color) return;

    setSelectedColor(color);
    const name = getColorName(color);
    setColorName(name);

    const exists = await checkColorExists(color);

    handleInputChange("colorCode", {
      name: name,
      code: color,
      exists: exists.exists,
      existProjectName: exists.projectName,
    });
  };

  const handleAccessManagement = () => {
    if (!isEditMode && formData.clientId === "") return;

    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    const currentUser = storedUser ? JSON.parse(storedUser) : null;

    const selectedProject = projectsData.find(
      (project) => project.clientId === formData.clientId,
    );

    setAccessModal({
      visible: true,
      currentAccess: formData.accessGrantedTo || [],
      creator: isEditMode
        ? formData.creator
        : selectedProject?.creator || currentUser,
      showTransferSelection: false,
    });
  };

  const handleGrantAccess = (employeeId) => {
    const alreadyHasAccess = formData.accessGrantedTo?.some(
      (access) => access.employeeId === employeeId,
    );

    if (alreadyHasAccess) {
      notify({
        title: "Warning",
        message: "Access already granted to this admin",
      });
      return;
    }

    setFormData((prev) => ({
      ...prev,
      accessGrantedTo: [
        ...(prev.accessGrantedTo || []),
        {
          employeeId,
          grantedAt: new Date(),
        },
      ],
    }));
  };

  const handleRevokeAccess = (employeeId) => {
    setFormData((prev) => ({
      ...prev,
      accessGrantedTo: prev.accessGrantedTo.filter(
        (access) => access.employeeId !== employeeId,
      ),
    }));
  };

  const handleTransferOwnership = async (newOwnerId) => {
    const confirmed = await confirm({
      type: "warning",
      title: "Transfer Ownership",
      message:
        "Are you sure you want to transfer ownership of this project? This action cannot be undone.",
      confirmText: "Yes, Transfer",
      cancelText: "Cancel",
    });

    if (!confirmed) return;

    const newOwner = teamHeads.find((head) => head.id === newOwnerId);

    if (!newOwner) {
      notify({
        title: "Error",
        message: "New owner not found",
      });
      return;
    }

    setFormData((prev) => ({
      ...prev,
      employeeID: newOwnerId,
      accessGrantedTo: prev.accessGrantedTo.filter(
        (access) => access.employeeId !== newOwnerId,
      ),
      creator: newOwner,
    }));

    setEmployeeID(newOwnerId);

    setTeamHeads((prev) =>
      prev.map((head) =>
        head.id === newOwnerId
          ? { ...head, isOwner: true }
          : { ...head, isOwner: false },
      ),
    );

    setAccessModal((prev) => ({
      ...prev,
      creator: newOwner,
      showTransferSelection: false,
    }));
  };

  const closeAccessModal = () => {
    setAccessModal({
      visible: false,
      currentAccess: [],
      creator: null,
      showTransferSelection: false,
    });
  };

  const handleStatusChange = (newStatus) => {
    setPendingStatus(newStatus);
    setShowReasonModal(true);
  };

  const handleConfirmStatusChange = () => {
    if (!statusReason.trim()) {
      notify({
        title: "Warning",
        message: "Please provide a reason for the status change",
      });
      return;
    }

    handleInputChange("status", pendingStatus);

    setFormData((prev) => ({
      ...prev,
      pendingStatusReason: statusReason,
    }));

    setShowReasonModal(false);
    setPendingStatus(null);
    setStatusReason("");
  };

  const handleCancelStatusChange = () => {
    setShowReasonModal(false);
    setPendingStatus(null);
    setStatusReason("");
  };

  const handleSave = async () => {
    const requiredFields = [
      { field: "priority", label: "Priority" },
      { field: "colorCode", label: "Color Code", check: (val) => val?.code },
    ];

    if (!isEditMode) {
      requiredFields.unshift({ field: "clientId", label: "Project Name" });
    }

    for (let item of requiredFields) {
      const value = formData[item.field];
      const isEmpty = item.check ? !item.check(value) : !value;
      if (isEmpty) {
        notify({ title: "Warning", message: `Please select ${item.label}` });
        return;
      }
    }

    if (formData.colorCode?.exists) {
      setShowColorWarning(true);
      setTimeout(() => setShowColorWarning(false), 3000);
      return;
    }

    setLoading(true);

    try {
      const url = isEditMode
        ? `${import.meta.env.VITE_API_BASE_URL}/projects/${projectId}`
        : `${import.meta.env.VITE_API_BASE_URL}/NewProjectDetails`;

      const method = isEditMode ? "PUT" : "POST";

      let payload;
      if (isEditMode) {
        payload = {
          priority: formData.priority,
          colorCode: formData.colorCode,
          accessGrantedTo: formData.accessGrantedTo,
          teamHead: formData.teamHead,
          employeeID: formData.employeeID,
          clientId: formData.clientId,
        };

        if (formData.status && formData.status !== originalStatus) {
          payload.status = formData.status;
          payload.reason = formData.pendingStatusReason || "";

          payload.statusHistory = [
            ...(formData.statusHistory || []),
            {
              status: formData.status,
              changedBy: employeeID,
              reason: formData.pendingStatusReason || "",
            },
          ];
        }
      } else {
        payload = formData;
      }

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        notify({
          title: "Success",
          message: isEditMode
            ? "Project updated successfully!"
            : "Project added successfully!",
        });

        if (
          isEditMode &&
          formData.status &&
          formData.status !== originalStatus
        ) {
          setOriginalStatus(formData.status);
          setFormData((prev) => ({
            ...prev,
            pendingStatusReason: "",
          }));
        }

        navigate("/projects");
      } else {
        notify({
          title: "Error",
          message: `Error ${isEditMode ? "updating" : "adding"} project: ${
            data.message
          }`,
        });
      }
    } catch (err) {
      notify({
        title: "Error",
        message: `Error ${isEditMode ? "updating" : "adding"} project: ${err}`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handledownload = async (filePath) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}${filePath.path}`,
      );
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = filePath.originalName;

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed:", err);
    }
  };

  const AccessManagementModal = () => {
    if (!accessModal.visible) return null;

    let currentUserId = employeeID;
    const currentOwnerId = accessModal.creator?.id || formData.employeeID;
    const hasAccessIds =
      formData.accessGrantedTo?.map((a) => a.employeeId) || [];

    return (
      <div
        className="fixed inset-0 bg-black/25 backdrop-blur-[0.1px] flex items-center justify-center z-50"
        onClick={closeAccessModal}
      >
        <div
          className="bg-white rounded-lg w-[28%] max-h-[60vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center px-[1.2vw] py-[0.8vw] border-b border-gray-200">
            <h2 className="text-[1.1vw] font-semibold flex items-center">
              <Shield className="w-[1.2vw] h-[1.2vw] mr-[0.3vw] text-blue-600" />
              Add supporting person's
            </h2>
            <button
              onClick={closeAccessModal}
              className="p-[0.4vw] hover:bg-gray-100 rounded-full cursor-pointer"
            >
              <X className="w-[1.2vw] h-[1.2vw]" />
            </button>
          </div>

          <div className="overflow-y-auto p-[1.2vw] space-y-[1vw]">
            <div>
              <div className="flex justify-between items-center mb-[0.9vw]">
                <h3 className="text-[0.95vw] font-medium mb-[0.9vw]">
                  Creator (You)
                </h3>

                {isEditMode && (
                  <button
                    onClick={() => {
                      setAccessModal((prev) => ({
                        ...prev,
                        showTransferSelection: !prev.showTransferSelection,
                      }));
                    }}
                    className="px-[0.8vw] py-[0.2vw] bg-orange-100 text-orange-700 rounded-full text-[0.78vw] font-medium hover:bg-orange-200 transition-colors cursor-pointer"
                  >
                    {accessModal.showTransferSelection
                      ? "Cancel Transfer"
                      : "Transfer Ownership"}
                  </button>
                )}
              </div>
              <div className="flex items-center space-x-[0.6vw] p-[0.7vw] bg-blue-50 rounded-lg">
                <div className="relative w-[2.2vw] h-[2.2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                  {accessModal.creator?.profile ? (
                    <>
                      <img
                        src={`${import.meta.env.VITE_API_BASE_URL}${
                          accessModal.creator.profile
                        }`}
                        alt={accessModal.creator.name}
                        className="w-full h-full rounded-full object-cover"
                        onError={(e) => {
                          e.target.style.display = "none";
                          e.target.nextSibling.classList.remove("hidden");
                        }}
                      />
                      <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                        {accessModal.creator.name?.[0]?.toUpperCase() || "?"}
                      </div>
                    </>
                  ) : (
                    accessModal.creator?.name?.charAt(0)?.toUpperCase() || "U"
                  )}
                </div>
                <div>
                  <div className="font-medium">{accessModal.creator?.name}</div>
                  <div className="text-[0.75vw] text-gray-600">
                    {accessModal.creator?.department}
                  </div>
                </div>
                <span className="ml-auto px-[0.7vw] py-[0.2vw] bg-blue-100 text-blue-800 rounded-full text-[0.75vw] font-medium">
                  Owner
                </span>
              </div>
            </div>

            {accessModal.showTransferSelection && (
              <div className="mt-[0.5vw] p-[0.7vw] bg-orange-50 rounded-lg border border-orange-200">
                <p className="text-[0.75vw] text-orange-800 mb-[0.5vw] font-medium">
                  Select new owner:
                </p>
                <div className="space-y-2 max-h-[15vh] overflow-y-auto">
                  {teamHeads
                    .filter(
                      (head) => head.id !== currentUserId && !head.isOwner,
                    )
                    .map((head) => (
                      <div
                        key={head.id}
                        className="flex items-center justify-between p-[0.5vw] bg-white rounded-lg hover:bg-orange-100 transition-colors cursor-pointer"
                        onClick={() => handleTransferOwnership(head.id)}
                      >
                        <div className="flex items-center space-x-[0.6vw]">
                          <div className="relative w-[2vw] h-[2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                            {head.profile ? (
                              <>
                                <img
                                  src={`${import.meta.env.VITE_API_BASE_URL}${
                                    head.profile
                                  }`}
                                  alt={head.name}
                                  className="w-full h-full object-cover rounded-full"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                    e.target.nextSibling.classList.remove(
                                      "hidden",
                                    );
                                  }}
                                />
                                <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.8vw]">
                                  {head.name?.charAt(0)?.toUpperCase() || "?"}
                                </div>
                              </>
                            ) : (
                              head.name?.charAt(0)?.toUpperCase() || "U"
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-[0.8vw]">
                              {head.name}
                            </div>
                            <div className="text-[0.65vw] text-gray-600">
                              {head.department}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {formData.accessGrantedTo &&
              formData.accessGrantedTo.length > 0 && (
                <div>
                  <h3 className="text-[0.95vw] font-medium mb-[0.9vw]">
                    Current Access ({formData.accessGrantedTo.length})
                  </h3>
                  <div className="space-y-2">
                    {formData.accessGrantedTo.map((access) => {
                      const employee = teamHeads.find(
                        (h) => h.id === access.employeeId,
                      );
                      return (
                        <div
                          key={access.employeeId}
                          className="flex items-center justify-between p-[0.7vw] bg-green-50 rounded-lg"
                        >
                          <div className="flex items-center space-x-[0.6vw]">
                            <div className="w-[2.2vw] h-[2.2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                              {employee?.profile ? (
                                <div className="relative w-full h-full">
                                  <img
                                    src={`${import.meta.env.VITE_API_BASE_URL}${
                                      employee.profile
                                    }`}
                                    alt={employee.name}
                                    className="w-full h-full object-cover rounded-full"
                                    onError={(e) => {
                                      e.target.style.display = "none";
                                      e.target.nextSibling.style.display =
                                        "flex";
                                    }}
                                  />
                                  <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                                    {employee?.name?.[0]?.toUpperCase() || "?"}
                                  </div>
                                </div>
                              ) : (
                                employee?.name?.charAt(0)?.toUpperCase() || "U"
                              )}
                            </div>
                            <div>
                              <div className="font-medium">
                                {employee?.name}
                              </div>
                              <div className="text-[0.7vw] text-gray-600">
                                {employee?.department}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              handleRevokeAccess(access.employeeId)
                            }
                            className="px-[0.7vw] py-[0.2vw] bg-red-100 text-red-700 rounded-full text-[0.75vw] font-medium hover:bg-red-200 transition-colors cursor-pointer"
                          >
                            Revoke
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            <div>
              <h3 className="text-[0.95vw] font-medium mb-[0.9vw]">
                Grant Access to Admins
              </h3>
              {teamHeads.filter(
                (head) =>
                  head.id !== currentUserId &&
                  !hasAccessIds.includes(head.id) &&
                  head.id !== currentOwnerId,
              ).length === 0 ? (
                <p className="text-gray-500 text-center py-4 text-[0.8vw]">
                  No Admins available for access
                </p>
              ) : (
                <div className="space-y-2">
                  {teamHeads
                    .filter(
                      (head) =>
                        head.id !== currentUserId &&
                        !hasAccessIds.includes(head.id) &&
                        head.id !== currentOwnerId,
                    )
                    .map((head) => (
                      <div
                        key={head.id}
                        className="flex items-center justify-between p-[0.7vw] bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        <div className="flex items-center space-x-[0.6vw]">
                          <div className="w-[2.2vw] h-[2.2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                            {head.profile ? (
                              <div className="relative w-full h-full">
                                <img
                                  src={`${import.meta.env.VITE_API_BASE_URL}${
                                    head.profile
                                  }`}
                                  alt={head.name}
                                  className="w-full h-full object-cover rounded-full"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                    e.target.nextSibling.style.display = "flex";
                                  }}
                                />
                                <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                                  {head?.name?.[0]?.toUpperCase() || "?"}
                                </div>
                              </div>
                            ) : (
                              head.name?.charAt(0)?.toUpperCase() || "U"
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-[0.85vw]">
                              {head.name}
                            </div>
                            <div className="text-[0.7vw] text-gray-600">
                              {head.department}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => handleGrantAccess(head.id)}
                          className="px-[0.7vw] py-[0.2vw] bg-blue-100 text-blue-700 rounded-full text-[0.75vw] font-medium hover:bg-blue-200 transition-colors cursor-pointer"
                        >
                          Grant
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="h-[92vh] w-full max-h-full overflow-hidden pb-[1vw] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-[2vw] w-[2vw] border-b-2 border-blue-600 mx-auto mb-[1vw]"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[92vh] w-full max-h-full overflow-hidden pb-[1vw]">
      <div className="text-[0.9vw] text-gray-500 ml-[0.3vw] max-h-[5%] h-[4.5%]">
        <span
          onClick={() => navigate("/projects")}
          className="cursor-pointer hover:text-[#3B82F6]"
        >
          Projects
        </span>{" "}
        <span className="m-[0.3vw] h-[2vw] w-[1w]">{"/"}</span>
        <span className="text-[#3B82F6]">
          {isEditMode
            ? formData.companyName
            : formData.companyName || "New project"}
        </span>
      </div>

      <div className="bg-white rounded-[1vw] border border-gray-200 overflow-y-hidden max-h-[95%] h-[95%]">
        <div className="flex justify-between items-center bg-blue-100 px-[1vw] py-[0.2vw] h-[6%]">
          <h2 className="text-[0.9vw] font-medium text-gray-800">
            Project details
          </h2>
        </div>

        <div className="h-[87%] max-h-[87%] overflow-y-auto px-[1vw] py-[0.8vw] pr-[15%]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[1vw] mb-[1vw]">
            <div>
              <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                Project Name
              </label>
              {isEditMode ? (
                <div className="relative">
                  <input
                    type="text"
                    disabled
                    value={formData.projectName}
                    className="appearance-none w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                  />
                </div>
              ) : (
                <div className="relative">
                  <select
                    className="appearance-none w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none "
                    value={formData.clientId}
                    onChange={(e) => handleProjectSelect(e.target.value)}
                    disabled={isEditMode}
                  >
                    <option value="" disabled>
                      Select Project
                    </option>
                    {projectsData.map((project) => (
                      <option key={project.clientId} value={project.clientId}>
                        {project.projectName}
                      </option>
                    ))}
                  </select>
                  <IoIosArrowDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-700" />
                </div>
              )}
            </div>

            <div>
              <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                Priority
              </label>
              <div className="relative">
                <select
                  className="appearance-none w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none"
                  value={formData.priority}
                  onChange={(e) =>
                    handleInputChange("priority", e.target.value)
                  }
                >
                  <option value="" disabled>
                    Select Priority
                  </option>
                  {["High", "Medium", "Low"].map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
                <IoIosArrowDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-700" />
              </div>
            </div>

            <div>
              <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                Project Category
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Project Category"
                  disabled
                  value={formData.projectCategory}
                  onChange={(e) =>
                    handleInputChange("projectCategory", e.target.value)
                  }
                  className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                Start date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={formData.startDate}
                  disabled
                  onChange={(e) =>
                    handleInputChange("startDate", e.target.value)
                  }
                  className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                End date
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={formData.endDate}
                  disabled
                  onChange={(e) => handleInputChange("endDate", e.target.value)}
                  className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                />
              </div>
            </div>

            {(!isEditMode ||
              (isEditMode && formData.employeeID === employeeID) ||
              employeeRole === "Super Admin") && (
              <div>
                <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                  Supporting Person's ( optional )
                </label>
                <button
                  onClick={handleAccessManagement}
                  className="flex items-center gap-[0.8vw] px-[1.2vw] py-[0.3vw] text-[0.80vw] text-gray-700 bg-white border border-gray-600 rounded-full  hover:bg-gray-50 cursor-pointer"
                  title="Manage Access"
                >
                  <span>Add supporting person's</span>
                  {formData.accessGrantedTo &&
                    formData.accessGrantedTo.length > 0 && (
                      <span className="bg-blue-600 text-white text-[0.6vw] rounded-full min-w-[1vw] h-[1vw] flex items-center justify-center px-[0.15vw]">
                        {formData.accessGrantedTo.length}
                      </span>
                    )}
                </button>
              </div>
            )}

            {isEditMode && (
              <div>
                <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                  Project status
                </label>

                {originalStatus === "Canceled" ? (
                  <p className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700">
                    {originalStatus}
                  </p>
                ) : (
                  <div className="relative">
                    <select
                      className="appearance-none w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none"
                      value={formData.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                    >
                      {["In Progress", "Hold", "Canceled"].map((status) => (
                        <option
                          key={status}
                          value={status}
                          disabled={status === originalStatus}
                        >
                          {status}
                        </option>
                      ))}
                    </select>

                    <IoIosArrowDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-700" />
                  </div>
                )}
              </div>
            )}

            {projectMapping === "Both" && (
              <div>
                <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                  Project type
                </label>
                <div
                  className={`relative inline-flex rounded-full h-fit w-fit p-[0.3vw] transition-all duration-300 ${
                    formData.projectType === "concurrent"
                      ? "bg-blue-500"
                      : "bg-blue-500"
                  }`}
                  style={{ minWidth: "5vw" }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      handleInputChange("projectType", "concurrent")
                    }
                    disabled={isEditMode}
                    className={`relative flex-1 px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                      formData.projectType === "concurrent"
                        ? "bg-white text-blue-500 shadow-md"
                        : "text-white hover:text-gray-200"
                    } ${
                      isEditMode
                        ? "cursor-not-allowed opacity-95"
                        : "cursor-pointer"
                    }`}
                  >
                    Concurrent
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleInputChange("projectType", "sequential")
                    }
                    disabled={isEditMode}
                    className={`relative flex-1 px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                      formData.projectType === "sequential"
                        ? "bg-white text-blue-500 shadow-md"
                        : "text-white hover:text-gray-200"
                    } ${
                      isEditMode
                        ? "cursor-not-allowed opacity-95"
                        : "cursor-pointer"
                    }`}
                  >
                    Sequential
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                Color Code
              </label>
              <div className="relative" ref={colorPickerRef}>
                <input
                  type="text"
                  placeholder="Select color code"
                  value={selectedColor ? `${colorName} (${selectedColor})` : ""}
                  onClick={() => setShowColorPicker(!showColorPicker)}
                  readOnly
                  className={`w-full border border-gray-600 rounded-full px-[0.9vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-pointer ${
                    selectedColor ? "pl-[27%]" : ""
                  }`}
                />
                {selectedColor && (
                  <span
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-[4vw] h-[1vw] rounded-full"
                    style={{ backgroundColor: selectedColor }}
                  ></span>
                )}

                {showColorPicker && (
                  <div className="absolute mt-[0.2vw] w-full bg-white rounded-lg shadow-lg ring-1 ring-black ring-opacity-5 z-20 p-[0.7vw]">
                    <label className="block text-[0.8vw] text-gray-700 mb-[0.3vw]">
                      Select Color
                    </label>
                    <div className="flex items-center gap-[0.6vw]">
                      <input
                        type="color"
                        value={selectedColor || "#000000"}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="w-[5vw] h-[3vw] rounded border border-gray-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={selectedColor}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="flex-1 px-[0.7vw] py-[0.3vw] text-[0.75vw] border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="#000000"
                      />
                    </div>
                    {formData.colorCode?.exists && (
                      <p className="text-red-500 text-[0.7vw] mt-[0.5vw]">
                        This color code already taken for{" "}
                        {formData.colorCode.existProjectName}
                      </p>
                    )}
                  </div>
                )}

                {showColorWarning && (
                  <p className="absolute bottom-[-1.1vw] right-[0.7vw] text-red-500 text-[0.7vw] mt-[0.3vw] pointer-events-none">
                    Please select another color
                  </p>
                )}
              </div>
            </div>

            {!isEditMode && (
              <div
                className="flex items-center pt-[7.5%] cursor-pointer text-gray-700 hover:text-blue-500 transition-colors duration-200"
                onClick={() => setShowColorPopup(true)}
                title="view projects color code"
              >
                <img
                  src="/ProjectPages/research.webp"
                  alt="Research"
                  className="w-[1.3vw] h-[1.3vw] mr-[0.6vw]"
                />
                <span className="text-[0.85vw] font-medium">
                  View existing projects color code
                </span>
              </div>
            )}
          </div>

          <div className="mb-[1vw]">
            <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
              Project Description
            </label>
            <textarea
              rows={4}
              className="w-full border border-gray-600 rounded-xl px-[0.7vw] py-[0.6vw] text-[0.8vw] text-gray-700 focus:outline-none cursor-not-allowed"
              placeholder="Project Description"
              disabled
              value={formData.projectDescription}
              onChange={(e) =>
                handleInputChange("projectDescription", e.target.value)
              }
            />
          </div>

          <div className="mb-[1vw]">
            <h3 className="text-[0.85vw] text-gray-700 mb-[0.5vw] flex gap-1 relative inline-block">
              Contact Details
              <span className="absolute left-0 -bottom-[0.11vw] w-full h-[2.5px] bg-gray-300"></span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                  Contact Person
                </label>
                <input
                  type="text"
                  placeholder="Contact Person"
                  className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                  value={formData.contactPerson}
                  disabled
                  onChange={(e) =>
                    handleInputChange("contactPerson", e.target.value)
                  }
                />
              </div>
              <div>
                <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                  Phone number
                </label>
                <input
                  type="text"
                  placeholder="98765 43210"
                  disabled
                  className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                  value={formData.phoneNumber}
                  onChange={(e) =>
                    handleInputChange("phoneNumber", e.target.value)
                  }
                />
              </div>
              <div>
                <label className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
                  Email ID
                </label>
                <input
                  type="email"
                  placeholder="name@gmail.com"
                  disabled
                  className="w-full border border-gray-600 rounded-full px-[0.7vw] py-[0.3vw] text-[0.80vw] text-gray-700 focus:outline-none cursor-not-allowed"
                  value={formData.emailId}
                  onChange={(e) => handleInputChange("emailId", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="mb-[1vw]">
            <h3 className="block text-[0.85vw] text-gray-700 mb-[0.5vw]">
              Documents
            </h3>
            <div className="flex gap-[0.8vw] flex-wrap">
              {formData.documents.length > 0 ? (
                formData.documents.map((doc, index) => {
                  const fileUrl = `${import.meta.env.VITE_API_BASE_URL}${
                    doc.path
                  }`;
                  const ext = doc.path.split(".").pop().toLowerCase();
                  let previewSrc;
                  if (["png", "jpg", "jpeg"].includes(ext)) {
                    previewSrc = fileUrl;
                  } else if (ext === "pdf") {
                    previewSrc = "/ActivityPopupLogos/pdf.webp";
                  } else if (["doc", "docx"].includes(ext)) {
                    previewSrc = "/ActivityPopupLogos/docs.webp";
                  } else {
                    previewSrc = "/ActivityPopupLogos/file.webp";
                  }

                  return (
                    <div
                      key={index}
                      className="border border-gray-600 rounded-xl px-[0.3vw] py-[0.6vw] flex flex-col items-center justify-center w-[7vw] group relative"
                    >
                      <div className="relative w-[5vw] h-[5vw] mb-[0.5vw] rounded overflow-hidden">
                        <img
                          src={previewSrc}
                          alt={`Document ${index + 1}`}
                          className="w-full h-full object-contain"
                        />

                        <div
                          className="absolute inset-0 bg-gray-50 bg-opacity-0 group-hover:bg-opacity-70 transition-all duration-300 flex items-center justify-center opacity-0 group-hover:opacity-70 cursor-pointer"
                          onClick={() =>
                            setPreviewFile({
                              filepath: doc.path.replace(/^\//, ""),
                              filename: doc.originalName,
                            })
                          }
                        >
                          <div className="transform scale-75 group-hover:scale-100 transition-transform duration-300">
                            <EyeIcon />
                          </div>
                        </div>
                      </div>

                      <button
                        className="bg-blue-500 text-white rounded-md px-[0.8vw] py-[0.3vw] text-[0.75vw] cursor-pointer hover:bg-blue-600 transition-colors duration-200"
                        onClick={() => handledownload(doc)}
                        title="Download file"
                      >
                        Download
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="text-gray-500 text-[0.8vw]">
                  No documents available. Select a project to view documents.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pr-[1vw] h-[7%] pb-[0.5vw] gap-[1vw]">
          <button
            className="bg-gray-400 hover:bg-gray-500 text-white px-[1.3vw] py-[0.3vw] rounded-full text-[0.8vw] cursor-pointer"
            onClick={() => navigate("/projects")}
          >
            Cancel
          </button>
          {originalStatus === "Canceled" ? null : (
            <button
              className="bg-[#1B63FF] hover:bg-blue-700 text-white px-[1.6vw] py-[0.3vw] rounded-full text-[0.8vw] cursor-pointer"
              onClick={handleSave}
            >
              {isEditMode ? "Update" : "Save"}
            </button>
          )}
        </div>
      </div>

      {showColorPopup && (
        <div className="fixed inset-0 bg-black/25 backdrop-blur-[0.1px] flex items-center justify-center z-50">
          <div
            ref={colorPopupContentRef}
            className="bg-white rounded-xl shadow-xl w-[35vw] p-[1vw]"
          >
            <div className="sticky top-0 flex justify-between items-center border-b pb-[0.5vw] mb-[0.9vw] bg-white z-10">
              <h2 className="text-[1vw] font-medium text-gray-800">
                Existing Project Color Codes
              </h2>
              <button
                onClick={() => setShowColorPopup(false)}
                className="text-gray-500 hover:text-red-500 text-[1.2vw] font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {projectsData && projectsData.length > 0 ? (
              <ul className="space-y-[0.6vw] max-h-[60vh] overflow-y-auto">
                {colorCodes.length > 0 ? (
                  <ul className="space-y-[0.6vw]">
                    {colorCodes.map((project, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between border border-gray-200 rounded-lg p-[0.6vw]"
                      >
                        <span className="text-[0.85vw] text-gray-700 font-medium">
                          {project.projectName}
                        </span>
                        <div className="flex items-center gap-[1vw] w-[32%] justify-center">
                          <span
                            className="w-[3vw] h-[1.1vw] rounded-xl"
                            style={{
                              backgroundColor: project.colorCode || "#ccc",
                            }}
                          ></span>
                          <span className="text-[0.8vw] text-gray-600">
                            {project.colorCode || "N/A"}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-gray-500 text-[0.8vw]">
                    No projects found.
                  </p>
                )}
              </ul>
            ) : (
              <p className="text-gray-500 text-[0.8vw]">No projects found.</p>
            )}
          </div>
        </div>
      )}

      {previewFile && (
        <PreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      )}

      <AccessManagementModal />
      {showReasonModal && (
        <div className="fixed inset-0 bg-black/25 backdrop-blur-[0.1px] flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-[28%] p-[1.2vw]">
            <div className="flex justify-between items-center mb-[1vw]">
              <h3 className="text-[1vw] font-semibold">
                Change Status to {pendingStatus}
              </h3>
              <button
                onClick={handleCancelStatusChange}
                className="p-[0.4vw] hover:bg-gray-100 rounded-full cursor-pointer"
              >
                <X className="w-[1.2vw] h-[1.2vw]" />
              </button>
            </div>

            <div className="mb-[1vw]">
              <label className="block text-[0.85vw] font-medium text-gray-700 mb-[0.5vw]">
                Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Please provide a reason for this status change..."
                rows={4}
                className="w-full border border-gray-600 rounded-lg px-[0.7vw] py-[0.6vw] text-[0.8vw] text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-[1vw] justify-end">
              <button
                onClick={handleCancelStatusChange}
                className="px-[1.3vw] py-[0.3vw] bg-gray-400 hover:bg-gray-500 text-white rounded-full text-[0.8vw] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmStatusChange}
                className="px-[1.3vw] py-[0.3vw] bg-blue-600 hover:bg-blue-700 text-white rounded-full text-[0.8vw] cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const EyeIcon = () => (
  <svg
    className="w-[1.2vw] h-[1.2vw] text-gray-600 cursor-pointer"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
);
