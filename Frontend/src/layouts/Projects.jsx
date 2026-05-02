import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Outlet, useLocation } from "react-router-dom";
import { useNotification } from "../components/NotificationContext";

const Projects = () => {
  const navigate = useNavigate();
  const { notify } = useNotification();
  const location = useLocation();
  const tableBodyRef = useRef(null);

  const [ProjectCount, setProjectCount] = useState(0);
  const [allProjects, setAllProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [todayProjects, setTodayProjects] = useState([]);

  const [projectModes, setProjectModes] = useState("concurrent");
  const [projectMapping, setProjectMapping] = useState("Both");
  const [projectStatus, setProjectStatus] = useState("In Progress");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  const [loggedEmpDetails, setloggedEmpDetails] = useState({});

  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [showYoursOnly, setShowYoursOnly] = useState(true);
  const [selectedPercentageRange, setSelectedPercentageRange] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [employeeList, setEmployeeList] = useState([]);
  const filterRef = useRef(null);

  const percentageRanges = [
    { label: "0% - 25%", min: 0, max: 25 },
    { label: "26% - 50%", min: 26, max: 50 },
    { label: "51% - 75%", min: 51, max: 75 },
    { label: "76% - 100%", min: 76, max: 100 },
  ];

  const statusOptions = [
    { label: "Completed", value: "completed" },
    { label: "Delayed completed", value: "delayed" },
    { label: "In Progress", value: "inprogress" },
    { label: "Overdue", value: "overdue" },
    { label: "Not Started", value: "notstarted" },
  ];

  useEffect(() => {
    const calculateItemsPerPage = () => {
      if (tableBodyRef.current) {
        const tableHeight = tableBodyRef.current.offsetHeight;
        const rowHeight = 50;
        const calculatedItems = Math.floor(tableHeight / rowHeight);
        setItemsPerPage(calculatedItems > 0 ? calculatedItems : 10);
      }
    };

    calculateItemsPerPage();
    window.addEventListener("resize", calculateItemsPerPage);
    return () => window.removeEventListener("resize", calculateItemsPerPage);
  }, []);

  useEffect(() => {
    const userData =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    const userObj = userData ? JSON.parse(userData) : null;
    const userRole = {
      role: userObj?.role || "",
      id: userObj?.id || "",
    };

    setloggedEmpDetails(userRole);

    if (userObj?.projectTypeMapping && userObj.projectTypeMapping !== "Both") {
      setProjectMapping(userObj.projectTypeMapping);
      setProjectModes(userObj.projectTypeMapping.toLowerCase());
    } else {
      setProjectMapping("Both");
    }
  }, []);

  useEffect(() => {
    const fetchEmployees = async () => {
      if (loggedEmpDetails.role === "Super Admin") {
        try {
          const response = await fetch(
            `${import.meta.env.VITE_API_BASE_URL}/EmployeeRegister`
          );
          const data = await response.json();

          if (data.success) {
            setEmployeeList(data.data || []);
          }
        } catch (error) {
          console.error("Error fetching employees:", error);
        }
      }
    };

    fetchEmployees();
  }, [loggedEmpDetails.role]);

  useEffect(() => {
    if (loggedEmpDetails.id) {
      fetchProjects();
      fetchTodayDayReports();
    }
  }, [searchTerm, loggedEmpDetails.id, selectedEmployee, projectModes]);

  useEffect(() => {
    if (isBaseRoute && loggedEmpDetails.id) {
      fetchProjects();
      fetchProjectsCount();
      fetchTodayDayReports();
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setShowFilterDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    fetchProjectsCount();
  }, [loggedEmpDetails?.id, loggedEmpDetails?.role]);

  const getProjectStatus = (project) => {
    
    const today = ["Canceled", "Hold"].includes(projectStatus)
      ? new Date(project.statusHistory?.[project.statusHistory.length-1]?.createdAt) : new Date();

    let effectiveEndDate = new Date(project.endDate);

    if (project.correctionDate && project.correctionDate.length > 0) {
      const latestCorrection =
        project.correctionDate[project.correctionDate.length - 1];
      try {
        if (latestCorrection.time) {
          const cdDateObj = new Date(latestCorrection.date);
          const datePart = cdDateObj.toISOString().split("T")[0];
          effectiveEndDate = new Date(`${datePart}T${latestCorrection.time}`);
        } else {
          effectiveEndDate = new Date(latestCorrection.date);
        }
      } catch (e) {
        effectiveEndDate = new Date(latestCorrection.date);
      }
    }

    if (project.percentage === 100) {
      const reportDate = new Date(project.latestReportDate);
      if (reportDate > effectiveEndDate) {
        return "delayed";
      }
      return "completed";
    } else if (effectiveEndDate < today) {
      return "overdue";
    } else if (project.percentage > 1) {
      return "inprogress";
    } else {
      return "notstarted";
    }
  };

  const fetchTodayDayReports = async () => {
    if (!loggedEmpDetails.id || projectModes !== "concurrent") return;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/projects/employee-day-reports/${
          loggedEmpDetails.id
        }`
      );
      const data = await response.json();

      if (data.success) {
        const projectIds = data.data.map((report) => report.projectId);
        setTodayProjects(projectIds);
      }
    } catch (error) {
      console.error("Error fetching today's day reports:", error);
    }
  };

  const fetchProjectsCount = async () => {
    if (!loggedEmpDetails?.id || !loggedEmpDetails?.role) return;
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/NewProjectDetails/${
          loggedEmpDetails.id
        }?role=${loggedEmpDetails.role}`
      );
      const result = await response.json();
      if (result.status === "success") {
        setProjectCount(result.data.length);
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
    }
  };

  const fetchProjects = async () => {
    if (!loggedEmpDetails.id) return;

    setLoading(true);
    try {
      let empIDParam = null;

      if (
        loggedEmpDetails.role === "Employee" ||
        loggedEmpDetails.role === "Team Lead"
      ) {
        empIDParam = loggedEmpDetails.id;
      } else if (loggedEmpDetails.role === "Super Admin" && selectedEmployee) {
        empIDParam = selectedEmployee;
      }

      const response = await fetch(
        `${
          import.meta.env.VITE_API_BASE_URL
        }/projects?search=${searchTerm}&empID=${empIDParam || ""}&role=${
          loggedEmpDetails.role
        }&type=${projectModes}`
      );
      const data = await response.json();

      if (data.success) {
        setAllProjects(data.data || []);
      }
      setLoading(false);
    } catch (error) {
      console.error("Error fetching projects:", error);
      setLoading(false);
    }
  };

  const getFilteredProjects = () => {
    let filteredProjects = [...allProjects];

    if (
      showYoursOnly &&
      loggedEmpDetails.role !== "Employee" &&
      loggedEmpDetails.role !== "Super Admin"
    ) {
      filteredProjects = filteredProjects.filter(
        (project) =>
          project.employeeID === loggedEmpDetails.id ||
          project.employees.some((empId) => empId === loggedEmpDetails.id) ||
          project.accessGrantedTo?.some(
            (access) => access.employeeId === loggedEmpDetails.id
          )
      );
    }

    if (selectedPercentageRange) {
      const range = percentageRanges.find(
        (r) => r.label === selectedPercentageRange
      );
      if (range) {
        filteredProjects = filteredProjects.filter(
          (project) =>
            project.percentage >= range.min && project.percentage <= range.max
        );
      }
    }

    if (selectedStatus) {
      filteredProjects = filteredProjects.filter(
        (project) => getProjectStatus(project) === selectedStatus
      );
    }

    if (projectStatus) {
      if (projectStatus === "Completed") {
        filteredProjects = filteredProjects.filter(
          (project) => project.percentage === 100
        );
      } else if (projectStatus === "In Progress") {
        filteredProjects = filteredProjects.filter((project) => {
          const s = getProjectStatus(project);
          return (
            (s === "inprogress" || s === "notstarted" || s === "overdue") &&
            project.status !== "Hold" &&
            project.status !== "Canceled"
          );
        });
      } else {
        filteredProjects = filteredProjects.filter(
          (project) => (project.status || "In Progress") === projectStatus
        );
      }
    }

    return filteredProjects;
  };

  const getBaseFilteredProjects = () => {
    let filteredProjects = [...allProjects];

    if (
      showYoursOnly &&
      loggedEmpDetails.role !== "Employee" &&
      loggedEmpDetails.role !== "Super Admin"
    ) {
      filteredProjects = filteredProjects.filter(
        (project) =>
          project.employeeID === loggedEmpDetails.id ||
          project.employees.some((empId) => empId === loggedEmpDetails.id) ||
          project.accessGrantedTo?.some(
            (access) => access.employeeId === loggedEmpDetails.id
          )
      );
    }

    if (selectedPercentageRange) {
      const range = percentageRanges.find(
        (r) => r.label === selectedPercentageRange
      );
      if (range) {
        filteredProjects = filteredProjects.filter(
          (project) =>
            project.percentage >= range.min && project.percentage <= range.max
        );
      }
    }

    if (selectedStatus) {
      filteredProjects = filteredProjects.filter(
        (project) => getProjectStatus(project) === selectedStatus
      );
    }

    return filteredProjects;
  };

  const getGroupedAndSortedProjects = () => {
    const filteredProjects = getFilteredProjects();

    // Sort projects: working projects first, then by creation date
    const sortedProjects = [...filteredProjects].sort((a, b) => {
      const aIsWorking = todayProjects.includes(a._id);
      const bIsWorking = todayProjects.includes(b._id);

      // If one is working and the other isn't, working comes first
      if (aIsWorking && !bIsWorking) return -1;
      if (!aIsWorking && bIsWorking) return 1;

      // If both have same working status, sort by creation date
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    const groupedByCompany = {};
    sortedProjects.forEach((project) => {
      const company = project.companyName || "Unassigned";
      if (!groupedByCompany[company]) groupedByCompany[company] = [];
      groupedByCompany[company].push(project);
    });

    const sortedGroupedByCompany = {};
    Object.keys(groupedByCompany)
      .sort((a, b) => a.localeCompare(b))
      .forEach((company) => {
        sortedGroupedByCompany[company] = groupedByCompany[company];
      });

    return sortedGroupedByCompany;
  };

  const getPaginatedGroupedProjects = () => {
    const groupedProjects = getGroupedAndSortedProjects();
    const paginatedGrouped = {};
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    let currentIndex = 0;

    Object.entries(groupedProjects).forEach(([company, projects]) => {
      const projectsInThisCompany = [];
      projects.forEach((project) => {
        if (currentIndex >= startIndex && currentIndex < endIndex)
          projectsInThisCompany.push(project);
        currentIndex++;
      });
      if (projectsInThisCompany.length > 0)
        paginatedGrouped[company] = projectsInThisCompany;
    });

    return paginatedGrouped;
  };

  const paginatedGroupedProjects = getPaginatedGroupedProjects();

  const getPaginatedProjects = () => {
    const filteredProjects = getFilteredProjects();
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return filteredProjects.slice(startIndex, endIndex);
  };

  const filteredProjects = getFilteredProjects();
  const paginatedProjects = getPaginatedProjects();
  const totalPages = Math.ceil(filteredProjects.length / itemsPerPage);

  const baseFiltered = getBaseFilteredProjects();

  const statusCounts = {
    "In Progress": baseFiltered.filter((p) => {
      const s = getProjectStatus(p);
      return (
        (s === "inprogress" || s === "notstarted" || s === "overdue") &&
        p.status !== "Hold" &&
        p.status !== "Canceled"
      );
    }).length,
    Completed: baseFiltered.filter((p) => p.percentage === 100).length,
    Hold: baseFiltered.filter((p) => p.status === "Hold").length,
    Canceled: baseFiltered.filter((p) => p.status === "Canceled").length,
  };

  const handleClearFilters = () => {
    setSelectedPercentageRange("");
    setSelectedStatus("");
    setShowYoursOnly(false);
    setSelectedEmployee("");
  };

  const hasActiveFilters =
    selectedPercentageRange ||
    selectedStatus ||
    selectedEmployee ||
    (showYoursOnly &&
      loggedEmpDetails.role !== "Employee" &&
      loggedEmpDetails.role !== "Super Admin");

  const handleViewProject = (project, status) => {
    navigate("projectOverview/", {
      state: {
        projectId: project._id,
        projectName: project.projectName,
        projectType: projectModes,
        status: status,
        projectTab:projectStatus,
        statusHistory: project.statusHistory?.[project.statusHistory.length - 1],
      },
    });
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePageClick = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push("...");
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push("...");
        for (let i = totalPages - 3; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push("...");
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push("...");
        pages.push(totalPages);
      }
    }

    return pages;
  };

  const isBaseRoute = location.pathname === "/projects";

  const ProgressBar = ({ proj }) => {
    const getColor = () => {
      const status = getProjectStatus(proj);

      const bgcolor =
        status === "completed"
          ? "bg-[#22c55e]"
          : status === "overdue"
          ? "bg-[#ef4444]"
          : status === "delayed"
          ? "bg-[#eab308]"
          : status === "inprogress"
          ? "bg-[#6366f1]"
          : "bg-[#d1d5db]";

      return bgcolor;
    };

    return (
      <div className="w-[8vw] bg-gray-200 rounded-full h-[0.8vw] overflow-hidden">
        <div
          className={`h-[0.8vw] rounded-full ${getColor()} transition-all duration-300`}
          style={{ width: `${proj.percentage}%` }}
        />
      </div>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch (error) {
      return "N/A";
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchTerm,
    selectedPercentageRange,
    selectedStatus,
    showYoursOnly,
    selectedEmployee,
    itemsPerPage,
    projectStatus,
  ]);

  const handleEditProject = (project) => {
    navigate("newProject", {
      state: {
        projectId: project._id,
        isEditMode: true,
      },
    });
  };

  return (
    <div className="text-black min-h-[92%] max-h-[92%] w-[100%] max-w-[100%]  overflow-hidden">
      {isBaseRoute ? (
        <>
          <div className="w-[100%] h-[88vh] flex flex-col gap-[1.5vh] mt-[1vw] ">
            <div className="flex justify-between bg-white rounded-full shadow-sm p-[0.5vw] gap-[0.8vw] items-center w-full">
              <div className="relative flex gap-[0.8vw] min-w-[70%] ">
                <div
                  className={`flex  rounded-full h-fit  p-[0.3vw] transition-all duration-300 bg-blue-500 `}
                >
                  <button
                    type="button"
                    onClick={() => setProjectStatus("In Progress")}
                    className={`relative flex w-[8vw] items-center justify-center cursor-pointer px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                      projectStatus === "In Progress"
                        ? "bg-white text-blue-500 shadow-md"
                        : "text-white hover:text-gray-200"
                    }`}
                  >
                    In Progress
                    <span
                      className={`ml-[0.4vw] rounded-full px-[0.44vw] py-[0.11vw] text-[0.6vw] font-medium
                    ${
                      projectStatus === "In Progress"
                        ? "bg-blue-500 text-white"
                        : "bg-white text-black"
                    }`}
                    >
                      {statusCounts?.["In Progress"] ?? 0}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProjectStatus("Completed")}
                    className={`relative flex w-[8vw] items-center justify-center cursor-pointer px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                      projectStatus === "Completed"
                        ? "bg-white text-blue-500 shadow-md"
                        : "text-white hover:text-gray-200"
                    }`}
                  >
                    Completed
                    <span
                      className={`ml-[0.4vw] rounded-full px-[0.44vw] py-[0.11vw] text-[0.6vw] font-medium
                    ${
                      projectStatus === "Completed"
                        ? "bg-blue-500 text-white"
                        : "bg-white text-black"
                    }`}
                    >
                      {statusCounts?.Completed ?? 0}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setProjectStatus("Hold")}
                    className={`relative flex w-[8vw] items-center justify-center cursor-pointer px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                      projectStatus === "Hold"
                        ? "bg-white text-blue-500 shadow-md"
                        : "text-white hover:text-gray-200"
                    }`}
                  >
                    <span>Hold</span>

                    <span
                      className={`ml-[0.4vw] rounded-full px-[0.44vw] py-[0.11vw] text-[0.6vw] font-medium
                     ${
                       projectStatus === "Hold"
                         ? "bg-blue-500 text-white"
                         : "bg-white text-black"
                     }`}
                    >
                      {statusCounts?.Hold ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectStatus("Canceled")}
                    className={`relative flex w-[8vw] items-center justify-center cursor-pointer px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                      projectStatus === "Canceled"
                        ? "bg-white text-blue-500 shadow-md"
                        : "text-white hover:text-gray-200"
                    }`}
                  >
                    Canceled
                    <span
                      className={`ml-[0.4vw]  rounded-full px-[0.44vw] py-[0.11vw] text-[0.6vw] font-medium
                   ${
                     projectStatus === "Canceled"
                       ? "bg-blue-500 text-white"
                       : "bg-white text-black"
                   }`}
                    >
                      {statusCounts?.Canceled ?? 0}
                    </span>
                  </button>
                </div>

                <div className="flex  gap-[0.8vw]">
                  {projectMapping === "Both" && (
                    <div
                      className={`relative inline-flex rounded-full h-fit w-fit p-[0.3vw] transition-all duration-300 bg-black `}
                    >
                      <button
                        type="button"
                        onClick={() => setProjectModes("concurrent")}
                        className={`relative flex-1 cursor-pointer px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                          projectModes === "concurrent"
                            ? "bg-white text-black shadow-md"
                            : "text-white hover:text-gray-200"
                        }`}
                      >
                        Concurrent
                      </button>
                      <button
                        type="button"
                        onClick={() => setProjectModes("sequential")}
                        className={`relative flex-1 cursor-pointer px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                          projectModes === "sequential"
                            ? "bg-white text-black shadow-md"
                            : "text-white hover:text-gray-200"
                        }`}
                      >
                        Sequential
                      </button>
                    </div>
                  )}
                  {projectModes === "concurrent" && (
                  <button
                    type="button"
                    onClick={() => {
                      navigate("dayTask");
                    }}
                    className={` bg-white border-4 border-black text-black font-semibold cursor-pointer min-w-[7vw] px-[1.3vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full `}
                  >
                    Day task
                  </button>
                   )}
                </div>
              </div>

              {loggedEmpDetails.role !== "Employee" && (
                <div className=" flex  justify-end items-center gap-[0.5vw]">
                  {ProjectCount > 0 && (
                    <img
                      src="/ProjectPages/rightHand.png"
                      alt="Click hint"
                      className="h-[4vh] hand-animation"
                    />
                  )}

                  <button
                    onClick={() => {
                      if (ProjectCount === 0) {
                        notify({
                          title: "Warning",
                          message: "No Projects are onboarded in Activity",
                        });
                        return;
                      }
                      navigate("newProject");
                    }}
                    className="px-[0.8vw] py-[0.5vw] bg-black text-white rounded-full hover:bg-blue-700 text-[0.75vw] flex items-center justify-center cursor-pointer"
                  >
                    <span className="mr-[0.5vw] text-[0.72vw] text-black bg-white rounded-full w-[1.1vw] font-medium px-[0.5vw] flex justify-center items-center">
                      {ProjectCount}
                    </span>
                    New Projects
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm h-[94%] flex flex-col">
              <div className="flex items-center justify-between p-[0.8vw] h-[10%] flex-shrink-0">
                <div className="flex items-center gap-[0.5vw]">
                  <div className="flex gap-[0.4vw] items-center ml-[0.35vw]">
                    <span className="font-medium text-[0.9vw] text-gray-800">
                      All projects
                    </span>
                    <span className="text-[0.75vw] text-gray-500">
                      ({filteredProjects.length})
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-[0.7vw]">
                  <div className="relative">
                    <img
                      src="/ProjectPages/search.webp"
                      alt=""
                      className="w-[1.1vw] h-[1.1vw] absolute left-[0.5vw] top-1/2 transform -translate-y-1/2 text-gray-400"
                    />
                    <input
                      type="text"
                      placeholder="Search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-[2vw] pr-[1vw] py-[0.4vw] rounded-full text-[0.8vw] bg-gray-200 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>

                  <div className="relative" ref={filterRef}>
                    <button
                      onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                      className={`rounded-full hover:bg-gray-100 flex items-center gap-2 text-[0.8vw] px-[0.6vw] py-[0.4vw] text-gray-700 cursor-pointer ${
                        hasActiveFilters
                          ? "bg-blue-100 border border-blue-300"
                          : "bg-gray-200"
                      }`}
                    >
                      <img
                        src="/ProjectPages/filter.webp"
                        alt=""
                        className="w-[1.1vw] h-[1.1vw]"
                      />
                      Filter
                      {hasActiveFilters && (
                        <span className="bg-blue-600 text-white text-[0.6vw] px-[0.4vw] py-[0.05vw] rounded-full flex justify-center items-center">
                          {(selectedPercentageRange ? 1 : 0) +
                            (selectedStatus ? 1 : 0) +
                            (selectedEmployee ? 1 : 0) +
                            (showYoursOnly &&
                            loggedEmpDetails.role !== "Super Admin"
                              ? 1
                              : 0)}
                        </span>
                      )}
                    </button>

                    {showFilterDropdown && (
                      <div className="absolute right-0 mt-[0.3vw] w-[14vw] bg-white rounded-lg shadow-lg border border-gray-200 z-50">
                        <div className="p-[0.8vw]">
                          <div className="flex items-center justify-between mb-[0.8vw]">
                            <span className="font-semibold text-[0.85vw]">
                              Filters
                            </span>
                          </div>

                          {loggedEmpDetails.role === "Super Admin" && (
                            <div className="mb-[1vw]">
                              <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                                Employee
                              </label>
                              <select
                                value={selectedEmployee}
                                onChange={(e) =>
                                  setSelectedEmployee(e.target.value)
                                }
                                className="w-full px-[0.5vw] py-[0.3vw] text-[0.75vw] border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                              >
                                <option value="">All Employees</option>
                                {employeeList.map((emp) => (
                                  <option key={emp._id} value={emp._id}>
                                    {emp.employeeName}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="mb-[1vw]">
                            <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                              Progress Range
                            </label>
                            <select
                              value={selectedPercentageRange}
                              onChange={(e) =>
                                setSelectedPercentageRange(e.target.value)
                              }
                              className="w-full px-[0.5vw] py-[0.3vw] text-[0.75vw] border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            >
                              <option value="">All Ranges</option>
                              {percentageRanges.map((range) => (
                                <option key={range.label} value={range.label}>
                                  {range.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="mb-[0.75vw]">
                            <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                              Status
                            </label>
                            <select
                              value={selectedStatus}
                              onChange={(e) =>
                                setSelectedStatus(e.target.value)
                              }
                              className="w-full px-[0.5vw] py-[0.3vw] text-[0.75vw] border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            >
                              <option value="">All Status</option>
                              {statusOptions.map((status) => (
                                <option key={status.value} value={status.value}>
                                  {status.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {loggedEmpDetails.role !== "Employee" &&
                            loggedEmpDetails.role !== "Super Admin" && (
                              <div className="mb-[0.5vw] pt-[0.2vw] ml-[0.3vw] ">
                                <label className="flex items-center gap-[0.5vw] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={showYoursOnly}
                                    onChange={(e) =>
                                      setShowYoursOnly(e.target.checked)
                                    }
                                    className="w-[1vw] h-[1vw] cursor-pointer accent-blue-600"
                                  />
                                  <span className="text-[0.75vw] font-medium text-gray-700">
                                    Your projects
                                  </span>
                                </label>
                              </div>
                            )}

                          {hasActiveFilters && (
                            <button
                              onClick={handleClearFilters}
                              className="w-full flex items-center justify-end text-[0.7vw] text-gray-900 cursor-pointer mt-[0.7vw] ml-[0.2vw]"
                            >
                              <img
                                src="/ProjectPages/overview/clear-filter.webp"
                                alt="filter"
                                className="w-auto h-[0.9vw] mr-[0.4vw]"
                              />
                              Clear All Filters
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 min-h-0 h-[87%]">
                {loading ? (
                  <div className="flex items-center justify-center h-full min-h-[400px]">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  </div>
                ) : paginatedProjects.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-500">
                    <svg
                      className="w-16 h-16 mb-4 text-gray-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <p className="text-lg font-medium mb-2">
                      No projects found
                    </p>
                    <p className="text-[0.75vw] text-gray-400 mb-4">
                      {searchTerm || hasActiveFilters
                        ? "Try adjusting your search or filters"
                        : "Get started by creating your first project"}
                    </p>
                    {!searchTerm &&
                      !hasActiveFilters &&
                      loggedEmpDetails.role !== "Employee" && (
                        <button
                          onClick={() => {
                            if (ProjectCount === 0) {
                              notify({
                                title: "Warning",
                                message:
                                  "No projects are onboarded in Activity",
                              });
                              return;
                            }
                            navigate("newProject");
                          }}
                          className="px-[0.6vw] py-[0.3vw]  bg-[#0064ff] text-white rounded-2xl hover:bg-blue-700 text-[0.75vw] cursor-pointer"
                        >
                          + Add Project
                        </button>
                      )}
                  </div>
                ) : (
                  <div className="h-full mr-[0.8vw] mb-[0.8vw] ml-[0.8vw] border border-gray-300 rounded-xl overflow-auto">
                    <table className="w-full border-collapse border border-gray-300">
                      <thead className="bg-[#E2EBFF] sticky top-0">
                        <tr>
                          <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                            Project Name
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                            Admin
                          </th>
                          {!["Canceled", "Hold"].includes(projectStatus) ? (
                            <>
                              <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                                Start date
                              </th>
                              <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                                Deadline
                              </th>
                            </>
                          ) : (
                            <>
                              <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                                {projectStatus === "Hold"
                                  ? "Hold At"
                                  : "Canceled At"}
                              </th>
                              <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                                Reason
                              </th>
                            </>
                          )}
                          <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                            Progress
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                            Tasks
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                            Status
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-left text-[0.85vw] font-medium text-gray-800 border border-gray-300">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody ref={tableBodyRef}>
                        {Object.keys(paginatedGroupedProjects).length === 0 ? (
                          <tr>
                            <td colSpan="8" className="text-center py-4">
                              No projects
                            </td>
                          </tr>
                        ) : (
                          Object.entries(paginatedGroupedProjects).map(
                            ([company, projects]) => (
                              <React.Fragment key={company}>
                                <tr className="bg-gray-200">
                                  <td
                                    colSpan="8"
                                    className="px-[0.7vw] py-[0.3vw] text-[0.9vw] font-semibold text-gray-800"
                                  >
                                    {company}
                                  </td>
                                </tr>
                                  {projects.map((project) => {
                                    const status = getProjectStatus(project);
                                    const underReviewCount =
                                      project.underReviewCount || 0;

                                    const totalTasks = project.taskCount || 0;
                                    const completedTasks =
                                      project.completedTaskCount || 0;

                                    return (
                                      <tr
                                        key={project._id}
                                        className={`hover:bg-gray-50 ${
                                          todayProjects.includes(project._id)
                                            ? "border-2 border-blue-500 bg-blue-50"
                                            : ""
                                        }`}
                                      >
                                      <td className="px-[0.7vw] py-[0.7vw] border border-gray-300">
                                        <div className="flex items-center gap-[0.5vw]">
                                          {project.colorCode && (
                                            <div
                                              className="w-[2vw] h-[0.8vw] rounded-full flex-shrink-0"
                                              style={{
                                                backgroundColor:
                                                  project.colorCode.code,
                                              }}
                                              title={project.colorCode.name}
                                            />
                                          )}
                                          <span
                                            className="font-medium text-[0.85vw] line-clamp-1 break-words max-w-[20vw]"
                                            title={project.projectName}
                                          >
                                            {project.projectName}
                                          </span>
                                        </div>
                                      </td>

                                      <td className="px-[0.7vw] py-[0.6vw] border border-gray-300 w-fit">
                                        <div className="flex items-center gap-[0.8vw]">
                                          <div className="relative w-[1.8vw] h-[1.8vw]">
                                            <img
                                              src={`${
                                                import.meta.env
                                                  .VITE_API_BASE_URL
                                              }${project?.teamHead?.profile}`}
                                              alt={project?.teamHead?.name}
                                              className="w-full h-full rounded-full object-cover border-2 border-gray-200 shadow-sm"
                                              onError={(e) => {
                                                e.target.style.display = "none";
                                                e.target.nextSibling.style.display =
                                                  "flex";
                                              }}
                                            />
                                            <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                                              {project.teamHead?.name?.[0]?.toUpperCase() ||
                                                "?"}
                                            </div>
                                          </div>
                                          <span className="text-[0.8vw]">
                                            {project.teamHead?.name ||
                                              "Unassigned"}
                                          </span>
                                        </div>
                                      </td>
                                      {!["Canceled", "Hold"].includes(
                                        projectStatus,
                                      ) ? (
                                        <>
                                          <td className="px-[0.7vw] py-[0.6vw] text-[0.8vw] text-gray-600 border border-gray-300">
                                            {formatDate(project.startDate)}
                                          </td>
                                          <td className="px-[0.7vw] py-[0.6vw] text-[0.8vw] text-gray-600 border border-gray-300">
                                            {formatDate(project.endDate)}
                                          </td>
                                        </>
                                      ) : (
                                        <>
                                          <td className="px-[0.7vw] py-[0.6vw] text-[0.8vw] text-gray-600 border border-gray-300">
                                            {formatDate(
                                              project.statusHistory?.[
                                                project.statusHistory.length - 1
                                              ]?.createdAt,
                                            )}
                                          </td>
                                          <td
                                            className="px-[0.7vw] py-[0.6vw] text-[0.8vw] text-gray-600 border border-gray-300 truncate max-w-[10vw]"
                                            title={
                                              project.statusHistory?.[
                                                project.statusHistory.length - 1
                                              ]?.reason || "N/A"
                                            }
                                          >
                                            {project.statusHistory?.[
                                              project.statusHistory.length - 1
                                            ]?.reason || "N/A"}
                                          </td>
                                        </>
                                      )}
                                      <td className="px-[0.7vw] py-[0.6vw] border border-gray-300">
                                        <div className="flex items-center justify-center gap-[0.8vw]">
                                          <ProgressBar proj={project} />
                                          <span className="text-[0.75vw] text-gray-600">
                                            {project.percentage || 0}%
                                          </span>
                                          {underReviewCount > 0 && (
                                            <button
                                              className="text-[0.7vw] bg-black text-white rounded-full px-[0.45vw] py-[0.05vw] font-medium "
                                              title="Under Review Task's Count"
                                            >
                                              {underReviewCount}
                                            </button>
                                          )}
                                        </div>
                                      </td>

                                      {/* Tasks completed column */}
                                      <td className="px-[0.7vw] py-[0.6vw] border border-gray-300 text-center">
                                        {totalTasks > 0 ? (
                                          <span
                                            className={`text-[0.78vw] font-semibold px-[0.55vw] py-[0.15vw] rounded-full ${
                                              completedTasks === totalTasks
                                                ? "bg-green-100 text-green-700"
                                                : "bg-gray-100 text-gray-700"
                                            }`}
                                          >
                                            {completedTasks}/{totalTasks}
                                          </span>
                                        ) : (
                                          <span className="text-[0.75vw] text-gray-400">
                                            —
                                          </span>
                                        )}
                                      </td>

                                      <td className="px-[0.7vw] py-[0.82vw] border-b border-gray-300 flex justify-center ">
                                        <span
                                          className={`inline-block px-[0.2vw] py-[0.3vw] rounded-[0.5vw] min-w-[7.4vw] flex justify-center items-center text-center text-[0.7vw] font-medium ${
                                            status === "completed"
                                              ? "bg-[#22c55e] text-white"
                                              : status === "overdue"
                                                ? "bg-[#ef4444] text-white"
                                                : status === "delayed"
                                                  ? "bg-[#eab308] text-white"
                                                  : status === "inprogress"
                                                    ? "bg-[#6366f1] text-white"
                                                    : "bg-[#d1d5db] text-white"
                                          }`}
                                        >
                                          {status === "completed"
                                            ? "Completed"
                                            : status === "overdue"
                                              ? "Overdue"
                                              : status === "delayed"
                                                ? "Delayed completed"
                                                : status === "inprogress"
                                                  ? "In Progress"
                                                  : "Not Started"}
                                        </span>
                                      </td>
                                      <td className="px-[0.7vw] py-[0.85vw] border border-gray-300">
                                        <div className="flex justify-center items-center gap-[0.5vw]">
                                          {loggedEmpDetails.role ===
                                            "Super Admin" ||
                                          loggedEmpDetails.role ===
                                            "Employee" ||
                                          project.employeeID ===
                                            loggedEmpDetails.id ||
                                          project.accessGrantedTo?.some(
                                            (access) =>
                                              access.employeeId ===
                                              loggedEmpDetails.id,
                                          ) ||
                                          project.employees.some(
                                            (empId) =>
                                              empId === loggedEmpDetails.id,
                                          ) ? (
                                            <>
                                              {loggedEmpDetails.role !=
                                                "Employee" && (
                                                <button
                                                  onClick={() =>
                                                    handleEditProject(project)
                                                  }
                                                  className="px-[0.9vw] py-[0.18vw] flex items-center justify-center bg-blue-600 text-white rounded-full text-[0.65vw] hover:bg-blue-700 cursor-pointer"
                                                >
                                                  Edit
                                                </button>
                                              )}

                                              <button
                                                onClick={() =>
                                                  handleViewProject(
                                                    project,
                                                    status,
                                                  )
                                                }
                                                className="px-[0.7vw] flex items-center justify-center py-[0.18vw] bg-black text-white rounded-full text-[0.65vw] hover:bg-gray-900 cursor-pointer"
                                              >
                                                View
                                              </button>
                                            </>
                                          ) : (
                                            <span className="text-[0.75vw] text-gray-400">
                                              -
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </React.Fragment>
                            ),
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {!loading && paginatedProjects.length > 0 && (
                <div className="flex items-center justify-between p-[1.7vw] h-[5%] flex-shrink-0">
                  <button
                    onClick={handlePreviousPage}
                    disabled={currentPage === 1}
                    className={`flex items-center gap-[0.5vw] text-[0.9vw] ${
                      currentPage === 1
                        ? "text-gray-400 cursor-not-allowed"
                        : "text-gray-600 hover:text-gray-700 cursor-pointer"
                    }`}
                  >
                    ← <span>Previous</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {totalPages > 1 &&
                      getPageNumbers().map((page, index) =>
                        page === "..." ? (
                          <span
                            key={`ellipsis-${index}`}
                            className="text-[0.75vw] text-gray-600"
                          >
                            ...
                          </span>
                        ) : (
                          <button
                            key={page}
                            onClick={() => handlePageClick(page)}
                            className={`px-[0.4vw] py-[0.2vw] text-[0.7vw] rounded cursor-pointer ${
                              currentPage === page
                                ? "bg-blue-600 text-white"
                                : "text-gray-600 hover:bg-gray-100"
                            }`}
                          >
                            {String(page).padStart(2, "0")}
                          </button>
                        )
                      )}
                  </div>

                  <button
                    onClick={handleNextPage}
                    disabled={currentPage === totalPages}
                    className={`flex items-center gap-[0.5vw] text-[0.9vw] ${
                      currentPage === totalPages
                        ? "text-gray-400 cursor-not-allowed"
                        : "text-gray-600 hover:text-gray-700 cursor-pointer"
                    }`}
                  >
                    <span>Next</span> →
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <Outlet />
      )}
    </div>
  );
};

export default Projects;
