import React, { useState, useEffect } from "react";
import {
  User,
  Mail,
  Phone,
  Calendar,
  Briefcase,
  Users,
  Shield,
  Camera,
  Eye,
  EyeOff,
  Building2,
  Edit2,
  Trash2,
  X,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
} from "lucide-react";

import { useNotification } from "../components/NotificationContext";
import { useConfirm } from "../components//ConfirmContext";
import SearchIcon from "../assets/Images/ActivityIcons/Search.webp";
import close from "../assets/Images/NavIcons/close.webp";

const EmployeeManagement = ({ onclose }) => {
  const { notify } = useNotification();
  const confirm = useConfirm();
  const [view, setView] = useState("list");
  const [employees, setEmployees] = useState([]);
  const [mgmtView, setMgmtView] = useState(null); // null, 'department', 'designation'
  const [showControls, setShowControls] = useState(false);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [mgmtSearchTerm, setMgmtSearchTerm] = useState("");
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    employeeName: "",
    userName: "",
    emailId: "",
    password: "",
    contactNumber: "",
    role: "",
    department: "",
    designation: "",
    doj: "",
    gender: "",
    profile: "",
    dob: "",
    workingStatus: "",
    ctc: 0,
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [checking, setChecking] = useState(false);

  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [mgmtInput, setMgmtInput] = useState("");
  const [mgmtEditingId, setMgmtEditingId] = useState(null);
  const [mgmtProjectType, setMgmtProjectType] = useState("Both");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // const departments = [
  //   "Finance",
  //   "Production",
  //   "Purchase",
  //   "IT",
  //   "HR",
  //   "Marketing",
  //   "Operations",
  // ];
  const roles = ["Super Admin", "Admin", "Employee"];
  const workingStatuses = ["Active", "Inactive", "On Leave", "Probation"];

  useEffect(() => {
    fetchEmployees();
    fetchMetadata();
  }, []);

  const fetchMetadata = async () => {
    try {
      const [depRes, desRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_BASE_URL}/department`),
        fetch(`${import.meta.env.VITE_API_BASE_URL}/designation`),
      ]);
      const deps = await depRes.json();
      const dess = await desRes.json();
      setDepartments(deps || []);
      setDesignations(dess || []);
    } catch (error) {
      console.error("Error fetching metadata:", error);
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const [filteredDepartments, setFilteredDepartments] = useState([]);
  const [filteredDesignations, setFilteredDesignations] = useState([]);

  useEffect(() => {
    const searchLow = searchTerm.toLowerCase();

    setFilteredEmployees(
      employees.filter(
        (emp) =>
          emp.employeeName?.toLowerCase().includes(searchLow) ||
          emp.userName?.toLowerCase().includes(searchLow) ||
          emp.emailId?.toLowerCase().includes(searchLow) ||
          emp.department?.toLowerCase().includes(searchLow) ||
          emp.designation?.toLowerCase().includes(searchLow),
      ),
    );

    setFilteredDepartments(
      departments.filter((dep) =>
        (dep.category || dep.name || "").toLowerCase().includes(searchLow),
      ),
    );

    setFilteredDesignations(
      designations.filter((des) =>
        (des.category || des.name || "").toLowerCase().includes(searchLow),
      ),
    );
  }, [searchTerm, employees, departments, designations]);

  useEffect(() => {
    if (
      !formData.userName ||
      (editingEmployee && formData.userName === editingEmployee.userName)
    ) {
      setUsernameAvailable(null);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/employeeRegister/${
            formData.userName
          }`,
        );
        const data = await res.json();
        setUsernameAvailable(data.available);
      } catch (error) {
        console.error("Error checking username:", error);
        setUsernameAvailable(null);
      } finally {
        setChecking(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [formData.userName, editingEmployee]);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/employeeRegister/all`,
      );
      const data = await res.json();

      if (data.status) {
        setEmployees(data.employees || []);
      }
    } catch (error) {
      console.error("Error fetching employees:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddEmployee = () => {
    setEditingEmployee(null);
    setFormData({
      employeeName: "",
      userName: "",
      emailId: "",
      password: "",
      contactNumber: "",
      role: "",
      department: "",
      designation: "",
      doj: "",
      gender: "",
      profile: "",
      dob: "",
      workingStatus: "Active",
      ctc: 0,
    });
    setCurrentStep(1);
    setErrors({});
    setView("form");
  };

  const handleEditEmployee = (employee) => {
    setEditingEmployee(employee);
    setFormData({
      ...employee,
      password: "",
      profile: employee.profile || "",
    });
    setCurrentStep(1);
    setErrors({});
    setView("form");
  };

  const handleDeleteEmployee = async (id) => {
    const ok = await confirm({
      type: "error",
      title: `Are you sure you want to delete this employee ?`,
      message: "This action cannot be undone.\nAre you sure?",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
    });

    if (!ok) return;

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/employeeRegister/${id}`,
        {
          method: "DELETE",
        },
      );
      const data = await res.json();
      if (data.status) {
        notify({
          title: "Success",
          message: `Employee deleted successfully`,
        });
        fetchEmployees();
      } else {
        notify({
          title: "Error",
          message: `Failed to delete employee`,
        });
      }
    } catch (error) {
      console.error("Error deleting employee:", error);
      notify({
        title: "Error",
        message: `Error deleting employee`,
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const validateStep = (step) => {
    const newErrors = {};

    if (step === 1) {
      if (!formData.employeeName.trim())
        newErrors.employeeName = "Employee name is required";
      if (!formData.userName) newErrors.userName = "User name is required";
      // if (!formData.emailId.trim()) newErrors.emailId = "Email is required";
      // else if (!/\S+@\S+\.\S+/.test(formData.emailId))
      //   newErrors.emailId = "Email is invalid";
      if (!editingEmployee && !formData.password)
        newErrors.password = "Password is required";
      else if (formData.password && formData.password.length < 6)
        newErrors.password = "Password must be at least 6 characters";
    } else if (step === 2) {
      // if (!formData.contactNumber)
      //   newErrors.contactNumber = "Contact number is required";
      // if (!formData.gender) newErrors.gender = "Gender is required";
      // if (!formData.dob) newErrors.dob = "Date of birth is required";
      if (!formData.role) newErrors.role = "Role is required";
      if (!formData.workingStatus)
        newErrors.workingStatus = "Working status is required";

      // Validate CTC if provided
      if (
        formData.ctc !== "" &&
        (isNaN(Number(formData.ctc)) || Number(formData.ctc) < 0)
      )
        newErrors.ctc = "CTC must be a non-negative number";

      // if (!formData.designation.trim())
      //   newErrors.designation = "Designation is required";
      // if (!formData.doj) newErrors.doj = "Date of joining is required";
    }

    setErrors(newErrors);
    return (
      Object.keys(newErrors).length === 0 &&
      (editingEmployee
        ? formData.userName === editingEmployee.userName ||
          usernameAvailable !== false
        : usernameAvailable)
    );
  };

  const handleNext = () => {
    if (validateStep(1)) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    setCurrentStep(1);
  };

  const handleSubmit = async () => {
    if (validateStep(2)) {
      setIsLoading(true);
      try {
        const formDataToSend = new FormData();

        Object.keys(formData).forEach((key) => {
          if (key === "password" && editingEmployee && !formData[key]) {
            return;
          }

          // When editing, skip empty optional fields (so we don't overwrite existing values with empty strings)
          if (
            editingEmployee &&
            (formData[key] === "" ||
              formData[key] === null ||
              formData[key] === undefined) &&
            key !== "profile"
          ) {
            return;
          }

          // Special handling for CTC to ensure numeric value is sent
          if (key === "ctc") {
            if (
              formData.ctc === "" ||
              formData.ctc === null ||
              formData.ctc === undefined
            ) {
              return; // don't send empty ctc
            }
            formDataToSend.append("ctc", String(Number(formData.ctc)));
            return;
          }

          formDataToSend.append(key, formData[key]);
        });

        const url = editingEmployee
          ? `${import.meta.env.VITE_API_BASE_URL}/employeeRegister/${
              editingEmployee._id
            }`
          : `${import.meta.env.VITE_API_BASE_URL}/employeeRegister`;

        const res = await fetch(url, {
          method: editingEmployee ? "PUT" : "POST",
          body: formDataToSend,
        });

        const data = await res.json();

        if (data.status) {
          notify({
            title: "Success",
            message: editingEmployee
              ? "Employee updated successfully"
              : "Employee registered successfully",
          });

          setView("list");
          fetchEmployees();
        } else {
          notify({
            title: "Error",
            message: data.message || data.error || `Operation failed`,
          });
        }
      } catch (error) {
        console.error("Error:", error);

        notify({
          title: "Error",
          message: `An error occurred`,
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleMgmtAction = async (type, action, id = null) => {
    const endpoint = type === "department" ? "department" : "designation";
    const setter = type === "department" ? setDepartments : setDesignations;
    const items = type === "department" ? departments : designations;
    // Map data fields based on type
    const fieldName = "category";

    if (action === "add" || action === "update") {
      if (!mgmtInput.trim()) return;
      setIsSubmitting(true);
      try {
        const method = action === "update" ? "PUT" : "POST";
        const url =
          action === "update"
            ? `${import.meta.env.VITE_API_BASE_URL}/${endpoint}/${mgmtEditingId}`
            : `${import.meta.env.VITE_API_BASE_URL}/${endpoint}`;

        const body = { [fieldName]: mgmtInput };
        if (type === 'department') {
          body.projectType = mgmtProjectType;
        }

        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();

        if (data._id || data.id) {
          if (action === "update") {
            setter(
              items.map((item) =>
                (item._id || item.id) === mgmtEditingId ? data : item,
              ),
            );
            setMgmtEditingId(null);
          } else {
            setter([...items, data]);
          }
          setMgmtInput("");
          notify({
            title: "Success",
            message: `${type} ${action === "update" ? "updated" : "added"} successfully`,
          });
        }
      } catch (error) {
        console.error(error);
        notify({ title: "Error", message: `Failed to ${action} ${type}` });
      } finally {
        setIsSubmitting(false);
      }
    } else if (action === "delete") {
      const ok = await confirm({
        title: "Confirm Delete",
        message: `Are you sure you want to delete this ${type}?`,
        confirmText: "Yes, Delete",
        cancelText: "Cancel",
      });
      if (!ok) return;

      try {
        await fetch(`${import.meta.env.VITE_API_BASE_URL}/${endpoint}/${id}`, {
          method: "DELETE",
        });
        setter(items.filter((item) => (item._id || item.id) !== id));
        notify({ title: "Success", message: `${type} deleted successfully` });
      } catch (error) {
        console.error(error);
        notify({ title: "Error", message: `Failed to delete ${type}` });
      }
    }
  };

  if (view === "list") {
    if (loading) {
      return (
        <div
          className="min-h-screen font-sans bg-gray-100  text-black custom-scrollbar relative overflow-hidden flex justify-center items-center"
          style={{
            overflowY: "auto",
            maxHeight: "100%",
            width: "100%",
            maxWidth: "100%",
          }}
        >
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full h-full bg-gradient-to-br from-blue-50 to-purple-50 px-[1.2vw] py-[1.5vw] overflow-hidden text-black">
        <div className="max-w-[95vw] mx-auto flex flex-col ">
          <div className=" relative  rounded-tl-[1vw] rounded-tr-[1vw] pb-[0.8vw] flex flex-col gap-[0.9vw]">
            <div>
              <h1 className="text-[1.3vw] font-normal text-gray-800">
                Manage Employees
              </h1>
            </div>

            <div className="flex items-center gap-[1vw] w-full">
              <button
                onClick={() => setShowControls(!showControls)}
                className="w-[2.2vw] h-[2.2vw] flex items-center justify-center bg-white border border-blue-200 rounded-[0.6vw] text-blue-600 hover:bg-blue-50 transition-all cursor-pointer shadow-sm active:scale-95"
                title="Toggle Controls"
              >
                {showControls ? (
                  <ChevronLeft size="1.2vw" />
                ) : (
                  <ChevronRight size="1.2vw" />
                )}
              </button>

              {showControls && (
                <div className="flex items-center gap-[0.8vw] animate-in slide-in-from-left duration-300">
                  <button
                    onClick={() => setMgmtView(null)}
                    className={`px-[1vw] py-[0.5vw] rounded-[0.7vw] font-bold text-[0.85vw] transition-all cursor-pointer active:scale-95 ${mgmtView === null ? "bg-blue-600 text-white" : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"}`}
                  >
                    Employee Details
                  </button>
                  <button
                    onClick={() => {
                      setMgmtView("department");
                      setMgmtInput("");
                      setMgmtEditingId(null);
                    }}
                    className={`px-[1vw] py-[0.5vw] rounded-[0.7vw] font-bold text-[0.85vw] transition-all cursor-pointer active:scale-95 ${mgmtView === "department" ? "bg-blue-600 text-white" : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"}`}
                  >
                    Department
                  </button>
                  <button
                    onClick={() => {
                      setMgmtView("designation");
                      setMgmtInput("");
                      setMgmtEditingId(null);
                    }}
                    className={`px-[1vw] py-[0.5vw] rounded-[0.7vw] font-bold text-[0.85vw] transition-all cursor-pointer active:scale-95 ${mgmtView === "designation" ? "bg-blue-600 text-white" : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"}`}
                  >
                    Designation
                  </button>
                </div>
              )}

              <div className="relative flex-1 max-w-[40vw]">
                <img
                  src={SearchIcon}
                  alt="Search"
                  className="w-[1.5vw] h-[1.5vw] absolute left-[0.8vw] top-1/2 -translate-y-1/2 opacity-50"
                />
                <input
                  type="text"
                  placeholder={`Search in ${mgmtView === null ? "Employee details" : mgmtView === "department" ? "Departments" : "Designations"}...`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-[3vw] pr-[1vw] py-[0.5vw] border border-gray-200 rounded-[0.8vw] text-[0.9vw] focus:border-blue-300 outline-none transition-all placeholder:text-gray-400 group"
                />
              </div>

              <div className="flex-1 flex justify-end">
                <button
                  onClick={handleAddEmployee}
                  className="flex items-center gap-[0.5vw] bg-blue-500 text-white px-[1.2vw] py-[0.55vw] rounded-[0.8vw] font-bold shadow-md hover:bg-blue-600 transition-all cursor-pointer active:scale-95 text-[0.85vw]"
                >
                  Add Employee
                </button>
              </div>
            </div>
            <span
              onClick={onclose}
              className="cursor-pointer hover:underline absolute top-[-0.4vw] right-[0vw] z-40 "
            >
              <img
                src="/ProjectPages/overview/close.webp"
                alt=""
                className="w-[1.8vw] h-[1.8vw] cursor-pointer transition-transform duration-200 hover:scale-110"
              />
            </span>
          </div>

          <div className="bg-transparent flex-1 flex flex-col min-h-0">
            {mgmtView === null ? (
              <div className="bg-white rounded-[1vw] shadow-lg overflow-hidden flex flex-col h-full border border-gray-200">
                <div className="max-h-[71.5vh] flex-1 flex flex-col overflow-hidden">
                  <div className="overflow-x-auto overflow-y-hidden flex ">
                    <table className="w-full table-fixed border-collapse">
                      <thead className="bg-blue-500 text-white sticky top-0 z-10 ">
                        <tr>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[4.5vw]">
                            Profile
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[12vw]">
                            Name
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[7vw]">
                            Emp ID
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[14vw]">
                            Email Address
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[10vw]">
                            Department
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[10vw]">
                            Designation
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[9vw]">
                            Role
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[7vw]">
                            Status
                          </th>
                          <th className="py-[1.2vw] px-[1.4vw] text-center align-middle font-bold text-[0.9vw] w-[8vw]">
                            Actions
                          </th>
                        </tr>
                      </thead>
                    </table>
                  </div>

                  <div className="overflow-y-auto flex-1 custom-scrollbar">
                    <table className="w-full table-fixed border-collapse">
                      <tbody className="divide-y divide-gray-100">
                        {filteredEmployees.length > 0 ? (
                          filteredEmployees.map((employee, index) => (
                            <tr
                              key={employee._id || index}
                              className="border-b border-gray-300 hover:bg-gray-50 transition-colors"
                            >
                              <td className="px-[1.4vw] py-[0.7vw] w-[4vw]">
                                {employee.profile ? (
                                  <div className="relative w-[2.3vw] h-[2.3vw]">
                                    <img
                                      src={`${import.meta.env.VITE_API_BASE_URL}${employee.profile}`}
                                      alt={employee.employeeName}
                                      className="w-full h-full rounded-full object-cover border-2 border-gray-200"
                                      onError={(e) => {
                                        e.target.style.display = "none";
                                        e.target.nextSibling.style.display =
                                          "flex";
                                      }}
                                    />
                                    <div className="hidden absolute inset-0 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 text-white flex items-center justify-center font-semibold text-[1.2vw]">
                                      {employee.employeeName?.[0]?.toUpperCase() ||
                                        "?"}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="w-[2.3vw] h-[2.3vw] rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white font-semibold text-[1.2vw]">
                                    {employee.employeeName
                                      ?.charAt(0)
                                      .toUpperCase()}
                                  </div>
                                )}
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] font-medium text-gray-900 text-[0.9vw] w-[10vw] truncate">
                                {employee.employeeName}
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] text-gray-700 text-[0.9vw] w-[7vw]">
                                {employee.userName}
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] text-gray-700 text-[0.9vw] w-[12vw] truncate">
                                {employee.emailId}
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] text-gray-700 text-[0.9vw] w-[8vw]">
                                {employee.department}
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] text-gray-700 text-[0.9vw] w-[10vw]">
                                {employee.designation}
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] w-[9vw]">
                                <span className="px-[0.6vw] py-[0.2vw] inline-block min-w-[7vw] text-center bg-blue-100 text-blue-800 rounded-full text-[0.8vw] font-bold">
                                  {employee.role === "Employee"
                                    ? "Associate"
                                    : employee.role}
                                </span>
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] w-[6vw]">
                                <span
                                  className={`px-[1vw] py-[0.3vw] rounded-full text-[0.9vw] ${employee.workingStatus === "Active" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                                >
                                  {employee.workingStatus}
                                </span>
                              </td>
                              <td className="px-[1.4vw] py-[0.7vw] w-[8vw]">
                                <div className="flex gap-[0.5vw]">
                                  <button
                                    onClick={() => handleEditEmployee(employee)}
                                    className="p-[0.6vw] text-blue-600 hover:bg-blue-100 rounded-full transition-colors cursor-pointer"
                                    title="Edit"
                                  >
                                    <Edit2 size="1.1vw" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleDeleteEmployee(employee._id)
                                    }
                                    className="p-[0.6vw] text-red-600 hover:bg-red-100 rounded-full transition-colors cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 size="1.1vw" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td
                              colSpan="9"
                              className="px-[1.5vw] py-[3vw] text-center text-gray-500 text-[1.1vw]"
                            >
                              {searchTerm
                                ? "No employees found matching your search"
                                : "No employees registered yet"}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-[1vw] p-[2vw] shadow-sm border border-gray-100 animate-in slide-in-from-bottom duration-500">
                <div className="flex items-center gap-[1.5vw] mb-[2vw]">
                  <div className="flex-1 max-w-[30vw]">
                    <input
                      type="text"
                      placeholder={`Enter ${mgmtView} name...`}
                      value={mgmtInput}
                      onChange={(e) => setMgmtInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" &&
                        handleMgmtAction(
                          mgmtView,
                          mgmtEditingId ? "update" : "add",
                        )
                      }
                      className="w-full h-[2.8vw] px-[1vw] bg-gray-50 border border-gray-200 rounded-[0.7vw] text-[0.9vw] outline-none focus:border-blue-300 transition-all font-medium text-gray-700"
                    />
                  </div>

                  {mgmtView === "department" && (
                    <div className="flex-1 max-w-[15vw]">
                      <select
                        value={mgmtProjectType}
                        onChange={(e) => setMgmtProjectType(e.target.value)}
                        className="w-full h-[2.8vw] px-[0.8vw] bg-gray-50 border border-gray-200 rounded-[0.7vw] text-[0.85vw] font-bold text-gray-600 outline-none focus:border-blue-300 cursor-pointer"
                      >
                        <option value="Concurrent">Concurrent</option>
                        <option value="Sequential">Sequential</option>
                        <option value="Both">Both</option>
                      </select>
                    </div>
                  )}

                  <button
                    onClick={() =>
                      handleMgmtAction(
                        mgmtView,
                        mgmtEditingId ? "update" : "add",
                      )
                    }
                    className="h-[2.8vw] px-[1.5vw] bg-blue-600 text-white rounded-[0.7vw] font-bold text-[0.85vw] hover:bg-blue-700 transition-all cursor-pointer active:scale-95 flex items-center justify-center min-w-[8vw]"
                  >
                    {isSubmitting ? (
                      <div className="w-[1vw] h-[1vw] border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : mgmtEditingId ? (
                      "Update"
                    ) : (
                      "Add"
                    )}
                  </button>
                  {mgmtEditingId && (
                    <button
                      onClick={() => {
                        setMgmtEditingId(null);
                        setMgmtInput("");
                      }}
                      className="h-[2.8vw] px-[1.2vw] bg-gray-100 text-gray-600 rounded-[0.7vw] font-bold text-[0.85vw] hover:bg-gray-200 transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div className="border border-gray-100 rounded-[0.8vw] overflow-hidden shadow-sm flex flex-col">
                  <div className="overflow-x-auto overflow-y-hidden">
                    <table className="w-full text-left table-fixed">
                      <thead className="bg-gray-50 text-gray-500 sticky top-0 z-10 border-b border-gray-100">
                        <tr>
                          <th className="px-[1.5vw] py-[1vw] text-[0.85vw] font-bold w-[4vw]">
                            S.No
                          </th>
                          <th className="px-[1.5vw] py-[1vw] text-[0.85vw] font-bold">
                            {mgmtView === "department"
                              ? "Department"
                              : "Designation"}
                          </th>
                          {mgmtView === "department" && (
                            <th className="px-[1.5vw] py-[1vw] text-[0.85vw] font-bold w-[12vw]">
                              Project Type
                            </th>
                          )}
                          <th className="px-[1.5vw] py-[1vw] text-[0.85vw] font-bold text-center w-[10vw]">
                            Action
                          </th>
                        </tr>
                      </thead>
                    </table>
                  </div>
                  <div className="max-h-[45vh] overflow-y-auto custom-scrollbar">
                    <table className="w-full text-left table-fixed">
                      <tbody className="divide-y divide-gray-50">
                        {(mgmtView === "department"
                          ? filteredDepartments
                          : filteredDesignations
                        ).map((item, index) => (
                          <tr
                            key={item._id || item.id}
                            className="hover:bg-gray-50/50 transition-colors"
                          >
                            <td className="px-[1.5vw] py-[0.9vw] text-gray-400 text-[0.85vw] font-medium w-[4vw]">
                              {index + 1}
                            </td>
                            <td className="px-[1.5vw] py-[0.9vw] text-gray-700 text-[0.9vw] font-semibold">
                              {item.category}
                            </td>
                            {mgmtView === "department" && (
                              <td className="px-[1.5vw] py-[0.9vw] w-[12vw]">
                                <span className={`px-[0.8vw] py-[0.3vw] rounded-full text-[0.75vw] font-bold ${
                                  item.projectType === 'Concurrent' ? 'bg-purple-100 text-purple-700' :
                                  item.projectType === 'Sequential' ? 'bg-orange-100 text-orange-700' :
                                  'bg-blue-100 text-blue-700'
                                }`}>
                                  {item.projectType || 'Both'}
                                </span>
                              </td>
                            )}
                            <td className="px-[1.5vw] py-[0.9vw] w-[10vw]">
                              <div className="flex justify-center gap-[0.8vw]">
                                <button
                                  onClick={() => {
                                    setMgmtEditingId(item._id || item.id);
                                    setMgmtInput(item.category);
                                    if (mgmtView === 'department') setMgmtProjectType(item.projectType || 'Both');
                                  }}
                                  className="p-[0.5vw] text-blue-600 hover:bg-blue-50 rounded-full transition-all cursor-pointer active:scale-90"
                                >
                                  <Edit2 size="0.9vw" />
                                </button>
                                <button
                                  onClick={() =>
                                    handleMgmtAction(
                                      mgmtView,
                                      "delete",
                                      item._id || item.id,
                                    )
                                  }
                                  className="p-[0.5vw] text-red-500 hover:bg-red-50 rounded-full transition-all cursor-pointer active:scale-90"
                                >
                                  <Trash2 size="0.9vw" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-[100%] h-[100%] flex items-center justify-center bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 relative text-gray-800">
      <button
        onClick={() => setView("list")}
        className="absolute z-1 top-[1vw] right-[1vw] p-[0.4vw] bg-white/20 rounded-full hover:bg-white/40 transition cursor-pointer"
      >
        <img src={close} alt="" className="w-[1.9vw] h-[1.9vw]" />
      </button>

      <div className="w-[38%] h-[90%] bg-white rounded-2xl shadow-2xl">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-400 via-purple-500 to-pink-500">
          <div className="absolute inset-0 bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 opacity-80"></div>
          <div className="absolute inset-0">
            {[...Array(20)].map((_, i) => (
              <div
                key={i}
                className={`absolute w-2 h-2 bg-white bg-opacity-20 rounded-full transition-all duration-[6000ms] ${
                  mounted ? "animate-pulse" : ""
                }`}
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 3}s`,
                  animationDuration: `${3 + Math.random() * 2}s`,
                }}
              ></div>
            ))}
          </div>
        </div>

        <div className="relative z-10 justify-center items-center w-[100%] h-[100%]">
          <div className="transition-all duration-1000 flex items-center justify-center h-[100%] max-h-[100%]">
            <div className="w-[100%] bg-white bg-opacity-95 backdrop-blur-lg rounded-2xl shadow-2xl p-[1.4vw] border border-white border-opacity-20">
              <div className="text-center mb-[1vw]">
                <h2 className="text-[1.5vw] font-bold text-gray-800">
                  Akira Controls
                </h2>
                <p className="text-gray-600 text-[0.9vw]">
                  {editingEmployee ? "Edit Employee" : "Employee Registration"}
                </p>

                <div className="flex items-center justify-center mt-[1.4vw] gap-[0.7vw]">
                  <div
                    className={`flex items-center ${
                      currentStep >= 1 ? "text-blue-600" : "text-gray-400"
                    }`}
                  >
                    <div
                      className={`w-[1.6vw] h-[1.6vw] rounded-full flex items-center justify-center text-[0.75vw] font-semibold ${
                        currentStep >= 1
                          ? "bg-blue-600 text-white"
                          : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      1
                    </div>
                    <span className="ml-[0.4vw] text-[0.9vw] font-medium">
                      Basic Info
                    </span>
                  </div>

                  <div
                    className={`flex items-center ${
                      currentStep >= 2 ? "text-blue-600" : "text-gray-400"
                    }`}
                  >
                    <div
                      className={`w-[1.6vw] h-[1.6vw] rounded-full flex items-center justify-center text-[0.75vw] font-semibold ${
                        currentStep >= 2
                          ? "bg-blue-600 text-white"
                          : "bg-gray-200 text-gray-600"
                      }`}
                    >
                      2
                    </div>
                    <span className="ml-[0.4vw] text-[0.9vw] font-medium">
                      Employment
                    </span>
                  </div>
                </div>
              </div>

              {currentStep === 1 && (
                <div className="space-y-[0.8vw]">
                  <div className="relative group">
                    <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User
                        color="gray"
                        className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                        size={"1vw"}
                      />
                      <input
                        type="text"
                        name="employeeName"
                        value={formData.employeeName}
                        onChange={handleInputChange}
                        className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                          errors.employeeName
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                        placeholder="Enter your full name"
                      />
                    </div>
                    {errors.employeeName && (
                      <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                        {errors.employeeName}
                      </p>
                    )}
                  </div>

                  <div className="relative group">
                    <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                      Emp ID *
                    </label>
                    <div className="relative group">
                      <Building2
                        color="gray"
                        className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                        size={"1vw"}
                      />
                      <input
                        type="text"
                        name="userName"
                        value={formData.userName}
                        onChange={handleInputChange}
                        className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                          errors.userName ? "border-red-500" : "border-gray-300"
                        }`}
                        placeholder="Enter employee ID"
                      />
                    </div>
                    {checking && (
                      <p className="text-gray-500 text-[0.75vw] mt-[0.2vw]">
                        Checking...
                      </p>
                    )}
                    {!editingEmployee && usernameAvailable === false && (
                      <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                        Username is already taken
                      </p>
                    )}
                    {!editingEmployee && usernameAvailable === true && (
                      <p className="text-green-500 text-[0.75vw] mt-[0.2vw]">
                        Username is available
                      </p>
                    )}
                    {errors.userName && (
                      <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                        {errors.userName}
                      </p>
                    )}
                  </div>

                  <div className="relative group">
                    <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        color="gray"
                        className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                        size={"1vw"}
                      />
                      <input
                        type="email"
                        name="emailId"
                        value={formData.emailId}
                        onChange={handleInputChange}
                        className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                          errors.emailId ? "border-red-500" : "border-gray-300"
                        }`}
                        placeholder="Enter your email address"
                      />
                    </div>
                    {errors.emailId && (
                      <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                        {errors.emailId}
                      </p>
                    )}
                  </div>

                  <div className="relative group">
                    <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                      Password{" "}
                      {editingEmployee ? "(Leave blank to keep current)" : "*"}
                    </label>
                    <div className="relative">
                      <Shield
                        color="gray"
                        className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                        size={"1vw"}
                      />
                      <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        value={formData.password}
                        onChange={handleInputChange}
                        className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                          errors.password ? "border-red-500" : "border-gray-300"
                        }`}
                        placeholder={
                          editingEmployee
                            ? "Leave blank to keep current"
                            : "Enter your password"
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        {showPassword ? (
                          <Eye size={"1vw"} />
                        ) : (
                          <EyeOff size={"1vw"} />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={handleNext}
                    className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white py-[0.5vw] px-[0.2vw] rounded-lg font-semibold shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-300 cursor-pointer"
                  >
                    Next Step →
                  </button>
                </div>
              )}

              {currentStep === 2 && (
                <div className="space-y-[0.8vw]">
                  <div className="flex-1 overflow-y-auto max-h-[50vh] p-[0.5vw] scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100 space-y-[0.8vw] pr-2">
                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Phone Number
                      </label>
                      <div className="relative">
                        <Phone
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <input
                          type="tel"
                          name="contactNumber"
                          value={formData.contactNumber}
                          onChange={handleInputChange}
                          className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                            errors.contactNumber
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                          placeholder="Enter phone number"
                        />
                      </div>
                      {errors.contactNumber && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.contactNumber}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Date of Birth
                      </label>
                      <div className="relative">
                        <Calendar
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <input
                          type="date"
                          name="dob"
                          value={formData.dob}
                          onChange={handleInputChange}
                          className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                            errors.dob ? "border-red-500" : "border-gray-300"
                          }`}
                        />
                      </div>
                      {errors.dob && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.dob}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.6vw]">
                        Gender
                      </label>
                      <div className="flex gap-6">
                        {["Male", "Female", "Other"].map((gender) => (
                          <label
                            key={gender}
                            className="flex items-center cursor-pointer"
                          >
                            <input
                              type="radio"
                              name="gender"
                              value={gender}
                              checked={formData.gender === gender}
                              onChange={handleInputChange}
                              className="w-[0.9vw] h-[0.9vw] text-blue-600 border-gray-300 focus:ring-blue-500 cursor-pointer"
                            />
                            <span className="ml-2 text-[0.9vw] text-gray-700">
                              {gender}
                            </span>
                          </label>
                        ))}
                      </div>
                      {errors.gender && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.gender}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Role *
                      </label>
                      <div className="relative">
                        <Briefcase
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <select
                          name="role"
                          value={formData.role}
                          onChange={handleInputChange}
                          className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                            errors.role ? "border-red-500" : "border-gray-300"
                          }`}
                        >
                          <option value="">Select role</option>
                          {roles.map((role) => (
                            <option key={role} value={role}>
                              {role === "Employee" ? "Associate" : role}
                            </option>
                          ))}
                        </select>
                      </div>
                      {errors.role && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.role}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Department
                      </label>
                      <div className="relative">
                        <Users
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <select
                          name="department"
                          value={formData.department}
                          onChange={handleInputChange}
                          className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                            errors.department
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                        >
                          <option value="" disabled>
                            Select department
                          </option>
                          {departments.map((dept) => (
                            <option key={dept.category} value={dept.category}>
                              {dept.category}
                            </option>
                          ))}
                        </select>
                      </div>
                      {errors.department && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.department}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Designation
                      </label>
                      <div className="relative">
                        <Briefcase
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <select
                          name="designation"
                          value={formData.designation}
                          onChange={handleInputChange}
                          className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                            errors.designation
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                        >
                          <option value="" disabled>
                            Select designation
                          </option>
                          {designations.map((des) => (
                            <option key={des._id || des.id} value={des.category}>
                              {des.category}
                            </option>
                          ))}
                        </select>
                      </div>
                      {errors.designation && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.designation}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        CTC (Annual)
                      </label>
                      <input
                        type="number"
                        name="ctc"
                        value={formData.ctc}
                        onChange={handleInputChange}
                        step="0.01"
                        className={`w-full px-[0.8vw] py-[0.6vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 ${
                          errors.ctc ? "border-red-500" : "border-gray-300"
                        }`}
                        placeholder="Enter CTC"
                      />
                      {errors.ctc && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.ctc}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Date of Joining
                      </label>
                      <div className="relative">
                        <Calendar
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <input
                          type="date"
                          name="doj"
                          value={formData.doj}
                          onChange={handleInputChange}
                          className={`w-full pl-[1.8vw] pr-[1vw] py-[0.5vw] border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 placeholder:text-[0.9vw] text-[0.85vw] ${
                            errors.doj ? "border-red-500" : "border-gray-300"
                          }`}
                        />
                      </div>
                      {errors.doj && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.doj}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Working Status *
                      </label>
                      <select
                        name="workingStatus"
                        value={formData.workingStatus}
                        onChange={handleInputChange}
                        className="w-full px-[0.8vw] py-[0.6vw] border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90"
                      >
                        {workingStatuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                      {errors.workingStatus && (
                        <p className="text-red-500 text-[0.75vw] mt-[0.2vw]">
                          {errors.workingStatus}
                        </p>
                      )}
                    </div>

                    <div className="relative group">
                      <label className="block text-[0.9vw] font-medium text-gray-700 mb-[0.3vw]">
                        Profile Picture
                      </label>
                      <div className="relative">
                        <Camera
                          color="gray"
                          className="absolute z-11 top-1/2 -translate-y-1/2 left-[0.5vw] text-gray-400 group-focus-within:text-blue-500 transition-colors"
                          size={"1vw"}
                        />
                        <input
                          type="file"
                          name="profile"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setFormData({ ...formData, profile: file });
                            }
                          }}
                          className="w-full pl-[1.8vw] pr-[1vw] py-[0.7vw] border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300 bg-white bg-opacity-50 backdrop-blur-sm hover:bg-opacity-70 focus:bg-opacity-90 text-[0.9vw]"
                        />
                      </div>
                      {formData.profile &&
                        typeof formData.profile === "object" && (
                          <img
                            src={URL.createObjectURL(formData.profile)}
                            alt="Preview"
                            className="mt-2 w-[4vw] h-[4vw] object-cover rounded-full border"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        )}
                      {formData.profile &&
                        typeof formData.profile === "string" && (
                          <img
                            src={`${import.meta.env.VITE_API_BASE_URL}${
                              formData.profile
                            }`}
                            alt="Current"
                            className="mt-2 w-[4vw] h-[4vw] object-cover rounded-full border"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        )}
                    </div>
                  </div>

                  <div className="flex gap-4 pt-[1vw]">
                    <button
                      onClick={handleBack}
                      className="flex-1 bg-gray-500 text-white py-[0.5vw] px-[0.2vw] rounded-lg font-semibold hover:bg-gray-600 transform hover:scale-[1.02] transition-all duration-300"
                    >
                      ← Back
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={isLoading}
                      className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white py-[0.5vw] px-[0.2vw] rounded-lg font-semibold shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                    >
                      {isLoading ? (
                        <div className="flex items-center justify-center">
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                          {editingEmployee ? "Updating..." : "Registering..."}
                        </div>
                      ) : editingEmployee ? (
                        "Update Employee"
                      ) : (
                        "Complete Registration"
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmployeeManagement;
