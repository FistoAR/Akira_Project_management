import React, { useState, useEffect } from "react";
import { Plus, Trash2, Shield, X } from "lucide-react";
import LeftArrowIcon from "../assets/Images/ActivityIcons/CollageArrow.webp";
import FilterIcon from "../assets/Images/ActivityIcons/FilterLogo.webp";
import SearchIcon from "../assets/Images/ActivityIcons/Search.webp";
import CardDot from "../assets/Images/ActivityIcons/CardDot.webp";
import Collage from "../assets/Images/ActivityIcons/CollageArrowCard.svg";
import OpenIcon from "../assets/Images/ActivityIcons/OpenIcon.webp";
import TimeIcon from "../assets/Images/ActivityIcons/TimeIcon.webp";
import FilterIcons from "../assets/Images/ActivityIcons/filter.webp";
import ClearFilter from "../assets/Images/ActivityIcons/clear-filter.webp";
import Edit from "../assets/Images/ActivityIcons/edit.svg";
import Access from "../assets/Images/ActivityIcons/access.webp";
import share from "../assets/Images/ActivityIcons/share.webp";
import AutoPopup from "../components/Activity_Popup_Router";
import { useConfirm } from "../components/ConfirmContext";
import { useNotification } from "../components/NotificationContext";

const ActivityMainPage = () => {
  const confirm = useConfirm();
  const { notify } = useNotification();
  const [activeTab, setActiveTab] = useState("Progress");
  const [loading, setLoading] = useState(false);
  const [draggedItem, setDraggedItem] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);
  const [dragOverPosition, setDragOverPosition] = useState(null);
  const [collapsedStages, setCollapsedStages] = useState({});
  const [allCollapsed, setAllCollapsed] = useState(false);
  const [popupVisible, setPopupVisible] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [OpenId, setActiveOpenId] = useState(null);
  const [touchStartPos, setTouchStartPos] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [filteredListCompanies, setFilteredListCompanies] = useState({});
  const [filter, setFilter] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchSuggestions, setSuchSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [masterEdit, setMasterEdit] = useState(0);
  const Listcompanies = {};
  const [teamHeads, setTeamHeads] = useState([]);
  const [accessModal, setAccessModal] = useState({
    visible: false,
    clientId: null,
    companyName: "",
    currentAccess: [],
    creator: null,
    showTransferSelection: false,
  });
  const [loadingAccess, setLoadingAccess] = useState(false);

  const [filterOptions, setFilterOptions] = useState({
    todayFollowups: false,
    missedFollowups: false,
    selectedDate: "",
    yourFollowups: true,
  });

  const [originalStages, setOriginalStages] = useState([
    {
      name: "Initiate",
      count: 0,
      color: "bg-blue-50 border-blue-200",
      items: [],
    },
    {
      name: "On Track",
      count: 0,
      color: "bg-yellow-50 border-yellow-200",
      items: [],
    },
    {
      name: "Budgetary",
      count: 0,
      color: "bg-pink-50 border-pink-200",
      items: [],
    },
    {
      name: "Outcome",
      count: 0,
      color: "bg-green-50 border-green-200",
      items: [],
    },
  ]);

  const [stages, setStages] = useState([
    {
      name: "Initiate",
      count: 0,
      color: "bg-blue-50 border-blue-200",
      items: [],
    },
    {
      name: "On Track",
      count: 0,
      color: "bg-yellow-50 border-yellow-200",
      items: [],
    },
    {
      name: "Budgetary",
      count: 0,
      color: "bg-pink-50 border-pink-200",
      items: [],
    },
    {
      name: "Outcome",
      count: 0,
      color: "bg-green-50 border-green-200",
      items: [],
    },
  ]);

  const [isProjectCategoryModalOpen, setIsProjectCategoryModalOpen] =
    useState(false);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categoryies, setCategoryies] = useState([]);
  const [itemsToDelete, setItemsToDelete] = useState([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteModalData, setDeleteModalData] = useState({
    clientId: null,
    projectName: null,
    companyName: null,
    deleteType: null, // 'soft' or 'hard'
    confirmationText: "",
  });
  const [deletedItems, setDeletedItems] = useState([]);
  const [loadingDeletedItems, setLoadingDeletedItems] = useState(false);

  const isSuperAdmin = () => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (!storedUser) return false;
    const user = JSON.parse(storedUser);
    return user.role === "Super Admin";
  };

  useEffect(() => {
    const fetchInitiateData = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/InitiateInsert`,
          {
            method: "GET",
          },
        );
        const data = await res.json();
        const today = new Date();
        const todayFormatted = `${String(today.getDate()).padStart(
          2,
          "0",
        )}-${String(today.getMonth() + 1).padStart(
          2,
          "0",
        )}-${today.getFullYear()}`;
        const transformedItems = data
          .filter((item) => item.dropStatus == 0)
          .map((item) => {
            const rawDate = item.nextFollowupDate
              ? new Date(item.nextFollowupDate)
              : null;

            let formattedDate = null;

            if (rawDate) {
              formattedDate = `${String(rawDate.getDate()).padStart(
                2,
                "0",
              )}-${String(rawDate.getMonth() + 1).padStart(
                2,
                "0",
              )}-${rawDate.getFullYear()}`;
            }

            return {
              id: item.clientId,
              company: item.companyName,
              type: item.projectDescription,
              assignee: item.projectCategory,
              date: formattedDate,
              status: "open",
              src: item.supplierLogo
                ? `${import.meta.env.VITE_API_BASE_URL}${item.supplierLogo}`
                : "",
              profileImg: item.employeeprofile
                ? `${import.meta.env.VITE_API_BASE_URL}${item.employeeprofile}`
                : null,
              rawDate: rawDate,
              projectName: item.projectName,
              isToday: formattedDate === todayFormatted,
              employeeName: item.employeeName,
              employeeID: item.employeeID,
              active: item.active,
              projectStatus: `${item.active > 3 ? item.Project_Status : null}`,
              accessGrantedTo: item.accessGrantedTo || [],
            };
          });

        const sortedItems = transformedItems.sort((a, b) => {
          if (a.isToday && !b.isToday) return -1;
          if (!a.isToday && b.isToday) return 1;
          return a.rawDate - b.rawDate;
        });

        const groupedByStage = {};
        sortedItems.forEach((item) => {
          const stageIndex = item.active ? item.active - 1 : 0;
          if (!groupedByStage[stageIndex]) groupedByStage[stageIndex] = [];
          groupedByStage[stageIndex].push(item);
        });

        const newStages = [
          {
            name: "Initiate",
            count: 0,
            color: "bg-blue-50 border-blue-200",
            items: groupedByStage[0] || [],
          },
          {
            name: "On Track",
            count: 0,
            color: "bg-yellow-50 border-yellow-200",
            items: groupedByStage[1] || [],
          },
          {
            name: "Budgetary",
            count: 0,
            color: "bg-pink-50 border-pink-200",
            items: groupedByStage[2] || [],
          },
          {
            name: "Outcome",
            count: 0,
            color: "bg-green-50 border-green-200",
            items: groupedByStage[3] || [],
          },
        ].map((stage) => ({
          ...stage,
          count: stage.items.length,
        }));

        setOriginalStages(newStages);

        // Super admin sees all cards, regular users see filtered cards
        if (isSuperAdmin()) {
          setStages(newStages);
        } else if (filterOptions.yourFollowups) {
          const storedUser =
            localStorage.getItem("user") || sessionStorage.getItem("user");
          const currentUserId = storedUser ? JSON.parse(storedUser).id : null;

          const filteredStages = newStages.map((stage) => {
            const filteredItems = stage.items.filter((item) => {
              return item.employeeID === currentUserId;
            });

            return {
              ...stage,
              items: filteredItems,
              count: filteredItems.length,
            };
          });

          setStages(filteredStages);
        } else {
          setStages(newStages);
        }
      } catch (error) {
        console.error("Error fetching initiate data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchInitiateData();
  }, [refresh, filterOptions.yourFollowups]);

  useEffect(() => {
    fetchTeamHeads();
  }, []);

  useEffect(() => {
    const fetchCategoryies = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/projectcategory`,
        );
        if (!response.ok) {
          throw new Error("Failed to fetch categoryies.");
        }
        const data = await response.json();
        const sortedCategoryies = data.sort((a, b) =>
          a.category.localeCompare(b.category),
        );
        setCategoryies(sortedCategoryies);
      } catch (err) {
        setError(err.message);
        notify({ title: "Error", message: err.message });
      } finally {
        setIsLoading(false);
      }
    };
    if (isProjectCategoryModalOpen) {
      fetchCategoryies();
    }
  }, [isProjectCategoryModalOpen, notify]);

  // --- END OF HOOKS SECTION ---

  const handleFilterOpen = (action) => {
    setFilter(action);
  };

  const handleFilterChange = (filterType, value) => {
    const newFilters = { ...filterOptions, [filterType]: value };
    setFilterOptions(newFilters);
    applyFilters(newFilters);
  };

  const applyFilters = (filters) => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    const currentUserId = storedUser ? JSON.parse(storedUser).id : null;

    if (
      !filters.todayFollowups &&
      !filters.missedFollowups &&
      !filters.selectedDate &&
      !filters.yourFollowups
    ) {
      setStages(originalStages);
      return;
    }

    const today = new Date();
    const todayFormatted = `${String(today.getDate()).padStart(
      2,
      "0",
    )}-${String(today.getMonth() + 1).padStart(2, "0")}-${today.getFullYear()}`;

    const filteredStages = originalStages.map((stage, stageIndex) => {
      if (stageIndex === 3 && !filters.yourFollowups) {
        return stage;
      }

      if (
        stageIndex === 3 &&
        filters.yourFollowups &&
        !filters.todayFollowups &&
        !filters.missedFollowups &&
        !filters.selectedDate
      ) {
        // Super admin skips "yourFollowups" filter for Outcome stage
        if (isSuperAdmin()) {
          return stage;
        }

        const filteredItems = stage.items.filter((item) => {
          const hasAccess =
            item.employeeID === currentUserId ||
            (item.accessGrantedTo &&
              item.accessGrantedTo.some(
                (access) => access.employeeId === currentUserId,
              ));
          return hasAccess;
        });

        return {
          ...stage,
          items: filteredItems,
          count: filteredItems.length,
        };
      }

      if (
        stageIndex === 3 &&
        (filters.todayFollowups ||
          filters.missedFollowups ||
          filters.selectedDate)
      ) {
        return stage;
      }

      const filteredItems = stage.items.filter((item) => {
        let dateToCheck = item.date;

        if (!dateToCheck) {
          // Super admin skips "yourFollowups" filter
          if (isSuperAdmin()) {
            return (
              !filters.todayFollowups &&
              !filters.missedFollowups &&
              !filters.selectedDate
            );
          }

          if (filters.yourFollowups && item.employeeID !== currentUserId) {
            return false;
          }
          return (
            !filters.todayFollowups &&
            !filters.missedFollowups &&
            !filters.selectedDate
          );
        }
        const itemDate = new Date(dateToCheck.split("-").reverse().join("-"));

        // Super admin skips "yourFollowups" filter but respects date filters
        if (
          !isSuperAdmin() &&
          filters.yourFollowups &&
          item.employeeID !== currentUserId
        ) {
          return false;
        }

        if (filters.todayFollowups && dateToCheck !== todayFormatted) {
          return false;
        }

        if (filters.missedFollowups && itemDate >= today) {
          return false;
        }

        if (filters.selectedDate) {
          const selectedDate = new Date(filters.selectedDate);
          const selectedFormatted = `${String(selectedDate.getDate()).padStart(
            2,
            "0",
          )}-${String(selectedDate.getMonth() + 1).padStart(
            2,
            "0",
          )}-${selectedDate.getFullYear()}`;
          if (dateToCheck !== selectedFormatted) {
            return false;
          }
        }

        return true;
      });

      return {
        ...stage,
        items: filteredItems,
        count: filteredItems.length,
      };
    });

    setStages(filteredStages);
  };

  const clearAllFilters = (button = "no") => {
    setFilterOptions({
      todayFollowups: false,
      missedFollowups: false,
      selectedDate: "",
      yourFollowups: button === "button" ? false : true,
    });
    setSearchQuery("");
    setSuchSuggestions([]);
    setShowSuggestions(false);
    setFilteredListCompanies({});

    if (isSuperAdmin()) {
      setStages(originalStages);
      return;
    }

    if (button === "button") {
      setStages(originalStages);
    } else {
      const storedUser =
        localStorage.getItem("user") || sessionStorage.getItem("user");
      const currentUserId = storedUser ? JSON.parse(storedUser).id : null;

      const filteredStages = originalStages.map((stage) => {
        const filteredItems = stage.items.filter((item) => {
          return item.employeeID === currentUserId;
        });

        return {
          ...stage,
          items: filteredItems,
          count: filteredItems.length,
        };
      });
      setStages(filteredStages);
    }
  };

  const getAllProjectNames = () => {
    const allProjects = [];
    originalStages.forEach((stage) => {
      stage.items.forEach((item) => {
        if (item.projectName && !allProjects.includes(item.projectName)) {
          allProjects.push(item.projectName);
        }
      });
    });
    return allProjects.sort();
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);

    if (value.trim()) {
      const projects = getAllProjectNames();
      const filtered = projects.filter((project) =>
        project.toLowerCase().includes(value.toLowerCase()),
      );
      setSuchSuggestions(filtered.slice(0, 8));
      setShowSuggestions(true);

      if (activeTab === "Progress") {
        applySearchFilter(value);
      } else if (activeTab === "List") {
        const searchFilteredList = {};
        Object.entries(Listcompanies).forEach(([id, data]) => {
          if (data.projectName.toLowerCase().includes(value.toLowerCase())) {
            searchFilteredList[id] = data;
          }
        });
        setFilteredListCompanies(searchFilteredList);
      }
    } else {
      setShowSuggestions(false);
      setSuchSuggestions([]);
      setFilteredListCompanies({});

      if (activeTab === "Progress") {
        if (hasActiveFilters()) {
          applyFilters(filterOptions);
        } else {
          setStages(originalStages);
        }
      }
    }
  };

  const applySearchFilter = (searchTerm) => {
    const searchFiltered = originalStages.map((stage) => ({
      ...stage,
      items: stage.items.filter(
        (item) =>
          item.projectName &&
          item.projectName.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
      count: stage.items.filter(
        (item) =>
          item.projectName &&
          item.projectName.toLowerCase().includes(searchTerm.toLowerCase()),
      ).length,
    }));
    setStages(searchFiltered);
  };

  const hasActiveFilters = () => {
    return (
      filterOptions.todayFollowups ||
      filterOptions.missedFollowups ||
      filterOptions.selectedDate
    );
  };

  const isValidDropTarget = (sourceStageIndex, targetStageIndex) => {
    return !(
      sourceStageIndex > targetStageIndex ||
      sourceStageIndex + 1 !== targetStageIndex
    );
  };

  const handleOpenPopup = (step, id = null, edit = 0) => {
    setActiveStep(step);
    setPopupVisible(true);
    setActiveOpenId(id);
    setMasterEdit(edit);
  };

  const handleClosePopup = () => {
    setPopupVisible(false);
    setRefresh((prev) => !prev);
  };

  const toggleStageCollapse = (stageIndex) => {
    setCollapsedStages((prev) => ({
      ...prev,
      [stageIndex]: !prev[stageIndex],
    }));
  };

  const toggleAllCollapse = () => {
    setAllCollapsed(!allCollapsed);
    if (!allCollapsed) {
      const allCollapsedObj = {};
      stages.forEach((_, index) => {
        allCollapsedObj[index] = true;
      });
      setCollapsedStages(allCollapsedObj);
    } else {
      setCollapsedStages({});
    }
  };

  const isStageCollapsed = (stageIndex) => {
    return allCollapsed || collapsedStages[stageIndex];
  };

  const getCurrentUserId = () => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    return storedUser ? JSON.parse(storedUser).id : null;
  };

  const canUserDragCard = (item) => {
    if (isSuperAdmin()) return true;

    const currentUserId = getCurrentUserId();
    if (!currentUserId) return false;

    if (item.employeeID === currentUserId) return true;

    if (
      item.accessGrantedTo &&
      item.accessGrantedTo.some((access) => access.employeeId === currentUserId)
    ) {
      return true;
    }

    return false;
  };

  const handleDragStart = (e, item, stageIndex) => {
    if (!canUserDragCard(item)) {
      e.preventDefault();
      return;
    }

    setDraggedItem({ item, sourceStageIndex: stageIndex });
    setIsDragging(true);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleTouchStart = (e, item, stageIndex) => {
    if (!canUserDragCard(item)) {
      return;
    }

    const touch = e.touches[0];
    setTouchStartPos({ x: touch.clientX, y: touch.clientY });
    setDraggedItem({ item, sourceStageIndex: stageIndex });
    setIsDragging(true);
  };

  const handleTouchMove = (e) => {
    if (!draggedItem || !touchStartPos) return;

    const touch = e.touches[0];
    const elementBelow = document.elementFromPoint(
      touch.clientX,
      touch.clientY,
    );

    const stageContainer = elementBelow?.closest("[data-stage-index]");
    if (stageContainer) {
      const stageIndex = parseInt(stageContainer.dataset.stageIndex);
      setDragOverStage(stageIndex);

      const cardsContainer = stageContainer.querySelector(".cards-container");
      if (cardsContainer) {
        const rect = cardsContainer.getBoundingClientRect();
        const y = touch.clientY - rect.top;
        const cards = cardsContainer.querySelectorAll(".drag-card");

        let insertPosition = 0;
        for (let i = 0; i < cards.length; i++) {
          const cardRect = cards[i].getBoundingClientRect();
          const cardMiddle = cardRect.top + cardRect.height / 2 - rect.top;
          if (y > cardMiddle) {
            insertPosition = i + 1;
          } else {
            break;
          }
        }
        setDragOverPosition(insertPosition);
      }
    }
  };

  const handleTouchEnd = (e) => {
    if (!draggedItem) return;
    const touch = e.changedTouches[0];
    const elementBelow = document.elementFromPoint(
      touch.clientX,
      touch.clientY,
    );
    const stageContainer = elementBelow?.closest("[data-stage-index]");

    if (stageContainer) {
      const targetStageIndex = parseInt(stageContainer.dataset.stageIndex);
      handleDrop({ preventDefault: () => {} }, targetStageIndex);
    }

    setTouchStartPos(null);
    setIsDragging(false);
    setDraggedItem(null);
    setDragOverStage(null);
    setDragOverPosition(null);
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverStage(null);
    setDragOverPosition(null);
    setIsDragging(false);
    setTouchStartPos(null);
  };

  const handleDragOver = (e, stageIndex) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverStage(stageIndex);

    const container = e.currentTarget.querySelector(".cards-container");
    if (container) {
      const rect = container.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const cards = container.querySelectorAll(".drag-card");

      let insertPosition = 0;
      for (let i = 0; i < cards.length; i++) {
        const cardRect = cards[i].getBoundingClientRect();
        const cardMiddle = cardRect.top + cardRect.height / 2 - rect.top;
        if (y > cardMiddle) {
          insertPosition = i + 1;
        } else {
          break;
        }
      }
      setDragOverPosition(insertPosition);
    }
  };

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDragOverStage(null);
      setDragOverPosition(null);
    }
  };

  const handleDrop = (e, targetStageIndex) => {
    e.preventDefault();

    if (!draggedItem) return;

    const { item, sourceStageIndex } = draggedItem;

    const droppedItemId = item.id;
    if (sourceStageIndex === targetStageIndex && dragOverPosition === null) {
      setDraggedItem(null);
      setDragOverStage(null);
      setDragOverPosition(null);
      return;
    }

    if (!isValidDropTarget(sourceStageIndex, targetStageIndex)) {
      setDraggedItem(null);
      setDragOverStage(null);
      setDragOverPosition(null);
      return;
    }

    const newStages = [...stages];

    newStages[sourceStageIndex].items = newStages[
      sourceStageIndex
    ].items.filter((_) => _ !== item);

    const insertPosition =
      dragOverPosition !== null
        ? dragOverPosition
        : newStages[targetStageIndex].items.length;
    newStages[targetStageIndex].items.splice(insertPosition, 0, item);

    newStages[sourceStageIndex].count =
      newStages[sourceStageIndex].items.length;
    newStages[targetStageIndex].count =
      newStages[targetStageIndex].items.length;

    setStages(newStages);
    setOriginalStages(newStages);
    setDraggedItem(null);
    setDragOverStage(null);
    setDragOverPosition(null);
    handleOpenPopup(targetStageIndex + 1, droppedItemId);
  };

  if (popupVisible) {
    return (
      <AutoPopup
        show={popupVisible}
        onClose={handleClosePopup}
        step={activeStep}
        OpenId={OpenId}
        edit={masterEdit}
      />
    );
  }

  if (activeTab === "List") {
    originalStages.forEach((stage) => {
      stage.items.forEach((item) => {
        if (item.projectName) {
          Listcompanies[item.id] = {
            company: item.company,
            projectName: item.projectName,
            active: item.active,
          };
        }
      });
    });
  }

  const handleDelete = async (id, company, projectName) => {
    setDeleteModalData({
      clientId: id,
      projectName: projectName || company,
      companyName: company,
      deleteType: null,
      confirmationText: "",
    });
    setShowDeleteModal(true);
  };

  const handleSoftDelete = async () => {
    if (deleteModalData.clientId) {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/DeleteClient/soft-delete/${deleteModalData.clientId}`,
          {
            method: "POST",
          },
        );
        const data = await response.json();
        if (data.success) {
          setShowDeleteModal(false);
          setRefresh((prev) => !prev);
          notify({
            title: "Success",
            message: `${deleteModalData.companyName} marked as inactive`,
          });
        } else {
          notify({
            title: "Error",
            message: data.error || "Failed to mark as inactive",
          });
        }
      } catch (err) {
        notify({
          title: "Error",
          message: `Failed: ${err.message}`,
        });
      }
    }
  };

  const handleHardDelete = async () => {
    if (deleteModalData.confirmationText !== deleteModalData.projectName) {
      notify({
        title: "Error",
        message:
          "Project name does not match. Please type the exact project name.",
      });
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/DeleteClient/hard-delete/${deleteModalData.clientId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectName: deleteModalData.projectName,
            confirmationText: deleteModalData.confirmationText,
          }),
        },
      );
      const data = await response.json();
      if (data.success) {
        setShowDeleteModal(false);
        setRefresh((prev) => !prev);
        notify({
          title: "Success",
          message: `${deleteModalData.companyName} permanently deleted`,
        });
      } else {
        notify({
          title: "Error",
          message: data.error || "Failed to delete permanently",
        });
      }
    } catch (err) {
      notify({
        title: "Error",
        message: `Failed: ${err.message}`,
      });
    }
  };

  const fetchDeletedItems = async () => {
    setLoadingDeletedItems(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/DeleteClient/deleted/items`,
      );
      const data = await response.json();
      if (data.success) {
        setDeletedItems(data.data || []);
      } else {
        setDeletedItems([]);
      }
    } catch (err) {
      console.error("Error fetching deleted items:", err);
      setDeletedItems([]);
    } finally {
      setLoadingDeletedItems(false);
    }
  };

  const handleRestore = async (clientId) => {
    const confirmed = await confirm({
      type: "info",
      title: "Restore Client",
      message: "Are you sure you want to restore this client?",
      confirmText: "Yes, Restore",
      cancelText: "Cancel",
    });

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/DeleteClient/restore/${clientId}`,
        {
          method: "POST",
        },
      );
      const data = await response.json();
      if (data.success) {
        notify({
          title: "Success",
          message: "Client restored successfully",
        });
        fetchDeletedItems();
        setRefresh((prev) => !prev);
      } else {
        notify({
          title: "Error",
          message: data.error || "Failed to restore",
        });
      }
    } catch (err) {
      notify({
        title: "Error",
        message: `Failed: ${err.message}`,
      });
    }
  };

  const fetchTeamHeads = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/access/team-heads`,
      );
      const data = await response.json();
      if (data.success) {
        setTeamHeads(data.data);
      }
    } catch (error) {
      console.error("Error fetching team heads:", error);
    }
  };

  const fetchClientAccess = async (clientId) => {
    setLoadingAccess(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/access/client-access/${clientId}`,
      );
      const data = await response.json();
      if (data.success) {
        return data.data;
      }
    } catch (error) {
      console.error("Error fetching client access:", error);
    } finally {
      setLoadingAccess(false);
    }
  };

  const handleAccessManagement = async (clientId, companyName) => {
    try {
      const accessData = await fetchClientAccess(clientId);
      if (accessData) {
        setAccessModal({
          visible: true,
          clientId: clientId,
          companyName: companyName,
          currentAccess: accessData.accessGrantedTo || [],
          creator: accessData.creator,
        });
      }
    } catch (error) {
      console.error("Error opening access management:", error);
      notify({
        title: "Error",
        message: "Failed to load access management data",
      });
    }
  };

  const handleGrantAccess = async (employeeId) => {
    const currentUserId = getCurrentUserId();
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/access/grant-access/${
          accessModal.clientId
        }`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employeeId, currentUserId }),
        },
      );
      const data = await response.json();
      if (data.success) {
        notify({ title: "Success", message: `Access granted successfully` });
        const updatedAccess = await fetchClientAccess(accessModal.clientId);
        setAccessModal((prev) => ({
          ...prev,
          currentAccess: updatedAccess.accessGrantedTo || [],
        }));
        setRefresh((prev) => !prev);
      } else {
        notify({
          title: "Error",
          message: data.error || "Failed to grant access",
        });
      }
    } catch (error) {
      notify({ title: "Error", message: "Failed to grant access" });
    }
  };

  const handleRevokeAccess = async (employeeId) => {
    const currentUserId = getCurrentUserId();
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/access/revoke-access/${
          accessModal.clientId
        }`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employeeId, currentUserId }),
        },
      );
      const data = await response.json();
      if (data.success) {
        notify({ title: "Success", message: `Access revoked successfully` });
        const updatedAccess = await fetchClientAccess(accessModal.clientId);
        setAccessModal((prev) => ({
          ...prev,
          currentAccess: updatedAccess.accessGrantedTo || [],
        }));
        setRefresh((prev) => !prev);
      } else {
        notify({
          title: "Error",
          message: data.error || "Failed to revoke access",
        });
      }
    } catch (error) {
      notify({ title: "Error", message: "Failed to revoke access" });
    }
  };

  const handleTransferOwnership = async (clientId, newOwnerId) => {
    const currentUserId = getCurrentUserId();
    const confirmed = await confirm({
      type: "warning",
      title: "Transfer Ownership",
      message:
        "Are you sure you want to transfer ownership of this client? This action cannot be undone.",
      confirmText: "Yes, Transfer",
      cancelText: "Cancel",
    });

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${
          import.meta.env.VITE_API_BASE_URL
        }/access/transfer-ownership/${clientId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newOwnerId, currentUserId }),
        },
      );
      const data = await response.json();
      if (data.success) {
        notify({
          title: "Success",
          message: `Ownership transferred successfully`,
        });
        setRefresh((prev) => !prev);
        closeAccessModal();
      } else {
        notify({
          title: "Error",
          message: data.error || "Failed to transfer ownership",
        });
      }
    } catch (error) {
      notify({ title: "Error", message: "Failed to transfer ownership" });
    }
  };

  const closeAccessModal = () => {
    setAccessModal({
      visible: false,
      clientId: null,
      companyName: "",
      currentAccess: [],
      creator: null,
      showTransferSelection: false,
    });
  };

  const handleAddCategory = async () => {
    const newProjectCategory = inputValue.trim();
    if (newProjectCategory === "") {
      notify({ title: "Warning", message: "Designation cannot be empty." });
      return;
    }
    if (
      categoryies.some(
        (d) => d.category.toLowerCase() === newProjectCategory.toLowerCase(),
      )
    ) {
      notify({
        title: "Warning",
        message: `"${newProjectCategory}" already exists.`,
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/projectcategory`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category: newProjectCategory }),
        },
      );

      if (!response.ok) throw new Error("Failed to add category.");

      const addedDesignation = await response.json();
      setCategoryies((prev) =>
        [...prev, addedDesignation].sort((a, b) =>
          a.category.localeCompare(b.category),
        ),
      );
      notify({
        title: "Success",
        message: `Added "${addedDesignation.category}".`,
      });
      setInputValue("");
    } catch (err) {
      notify({ title: "Error", message: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleItemForDeletion = (id) => {
    setItemsToDelete((prev) =>
      prev.includes(id)
        ? prev.filter((itemId) => itemId !== id)
        : [...prev, id],
    );
  };

  const handleConfirmDeletions = async () => {
    if (itemsToDelete.length === 0) return;

    setIsDeleting(true);
    const deletePromises = itemsToDelete.map((id) =>
      fetch(`${import.meta.env.VITE_API_BASE_URL}/projectcategory/${id}`, {
        method: "DELETE",
      }),
    );

    const results = await Promise.allSettled(deletePromises);
    const successfulIds = [];
    let failureCount = 0;

    results.forEach((result, index) => {
      if (result.status === "fulfilled" && result.value.ok) {
        successfulIds.push(itemsToDelete[index]);
      } else {
        failureCount++;
      }
    });

    if (successfulIds.length > 0) {
      setCategoryies((prev) => {
        const updatedCategoryies = prev.filter(
          (d) => !successfulIds.includes(d._id),
        );
        updatedCategoryies.sort((a, b) => a.category.localeCompare(b.category));

        return updatedCategoryies;
      });
      notify({
        title: "Success",
        message: `${successfulIds.length} category(s) removed.`,
      });
    }

    if (failureCount > 0) {
      notify({
        title: "Error",
        message: `Failed to remove ${failureCount} category(s).`,
      });
    }

    setItemsToDelete([]);
    setIsDeleting(false);
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !isSubmitting) {
      handleAddCategory();
    }
  };

  const XIcon = () => (
    <svg
      className="w-[1vw] h-[1vw]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {" "}
      <line x1="18" y1="6" x2="6" y2="18"></line>{" "}
      <line x1="6" y1="6" x2="18" y2="18"></line>{" "}
    </svg>
  );
  const TrashCanIcon = () => (
    <svg
      className="w-[1vw] h-[1vw] text-red-500"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {" "}
      <polyline points="3 6 5 6 21 6"></polyline>{" "}
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>{" "}
      <line x1="10" y1="11" x2="10" y2="17"></line>{" "}
      <line x1="14" y1="11" x2="14" y2="17"></line>{" "}
    </svg>
  );

  const ProjectCategoryModal = ({ onClose }) => {
    const handleClose = () => {
      setItemsToDelete([]);
      onClose();
    };
    const renderContent = () => {
      if (isLoading) {
        return (
          <p className="text-center text-gray-500 text-[0.9vw] py-[2vw]">
            Loading categoryies...
          </p>
        );
      }
      if (error) {
        return (
          <p className="text-center text-red-500 text-[0.9vw] py-[2vw]">
            Error: {error}
          </p>
        );
      }
      if (categoryies.length > 0) {
        return categoryies.map((category) => {
          const isMarkedForDeletion = itemsToDelete.includes(category._id);
          return (
            <div
              key={category._id}
              className={`border rounded-lg p-[0.8vw] flex items-center justify-between transition-colors ${
                isMarkedForDeletion
                  ? "bg-red-50 border-red-200 opacity-70"
                  : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              <p className="text-[0.8vw] font-medium text-gray-800">
                {category.category}
              </p>
              <button
                onClick={() => toggleItemForDeletion(category._id)}
                className="cursor-pointer p-[0.4vw] rounded-full hover:bg-red-100"
                title={`Mark ${category.category} for deletion`}
              >
                <TrashCanIcon />
              </button>
            </div>
          );
        });
      }
      return (
        <p className="text-center text-gray-500 text-[0.9vw] py-[2vw]">
          No category added yet.
        </p>
      );
    };
    return (
      <div
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-[2vw]"
        onClick={handleClose}
      >
        <div
          className="bg-white rounded-2xl shadow-2xl w-full max-w-[35vw] p-[2vw]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-start mb-[1.5vw]">
            <h2 className="text-[1vw] font-semibold text-gray-900">
              Manage Project category
            </h2>
            <button
              onClick={handleClose}
              className="text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-200 cursor-pointer p-1"
            >
              <XIcon />
            </button>
          </div>
          <div className="flex items-center gap-[0.8vw]">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="e.g., Frontend Developer"
              className="flex-grow border border-gray-300 rounded-full px-[1vw] py-[0.6vw] text-[0.8vw] text-black focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
              disabled={isSubmitting}
            />
            <button
              onClick={handleAddCategory}
              className="bg-blue-600 cursor-pointer text-white text-[0.8vw] font-medium px-[1.5vw] py-[0.6vw] rounded-full hover:bg-blue-700 transition-colors disabled:bg-blue-300 disabled:cursor-wait"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Adding..." : "Add"}
            </button>
          </div>
          <div
            className="mt-[2vw] max-h-[40vh] overflow-y-auto space-y-[0.8vw] p-1"
            style={{ scrollbarWidth: "thin" }}
          >
            {renderContent()}
          </div>
          <div className="flex justify-end items-center gap-[0.5vw] mt-[2vw]">
            <button
              onClick={handleClose}
              className="bg-gray-200 cursor-pointer text-gray-800 text-[0.8vw] font-medium px-[1.5vw] py-[0.6vw] rounded-full hover:bg-gray-300 transition-colors"
            >
              {itemsToDelete.length > 0 ? "Cancel" : "Close"}
            </button>
            {itemsToDelete.length > 0 && (
              <button
                onClick={handleConfirmDeletions}
                disabled={isDeleting}
                className="bg-red-600 cursor-pointer text-white text-[0.8vw] font-medium px-[1.5vw] py-[0.6vw] rounded-full hover:bg-red-700 transition-colors disabled:bg-red-300 disabled:cursor-wait"
              >
                {isDeleting
                  ? "Deleting..."
                  : `Deletion (${itemsToDelete.length})`}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const AccessManagementModal = () => {
    if (!accessModal.visible) return null;

    const currentUserId = getCurrentUserId();
    const hasAccessIds = accessModal.currentAccess.map(
      (access) => access.employeeId,
    );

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
              Manage Access - {accessModal.companyName}
            </h2>
            <button
              onClick={closeAccessModal}
              className="p-[0.4vw] hover:bg-gray-100 rounded-full cursor-pointer"
            >
              <X className="w-[1.2vw] h-[1.2vw]" />
            </button>
          </div>

          {loadingAccess ? (
            <div className="flex justify-center items-center py-8">
              <div className="animate-spin rounded-full h-[1.6vw] w-[1.6vw] border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <>
              <div className="p-[1.2vw] border-b border-gray-200">
                <div className="flex justify-between items-center mb-[0.9vw]">
                  <h3 className="text-[0.95vw] font-medium">Creator</h3>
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
                </div>

                <div className="flex items-center space-x-[0.6vw] p-[0.7vw] bg-blue-50 rounded-lg">
                  <div className="relative w-[2.2vw] h-[2.2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                    {accessModal.creator?.profile ? (
                      <>
                        <img
                          src={`${import.meta.env.VITE_API_BASE_URL}${
                            accessModal.creator.profile
                          }`}
                          alt={accessModal.creator.employeeName}
                          className="w-full h-full rounded-full object-cover"
                          onError={(e) => {
                            e.target.style.display = "none";
                            e.target.nextSibling.classList.remove("hidden");
                          }}
                        />
                        <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                          {accessModal.creator.employeeName?.[0]?.toUpperCase() ||
                            "?"}
                        </div>
                      </>
                    ) : (
                      accessModal.creator?.employeeName
                        ?.charAt(0)
                        ?.toUpperCase() || "U"
                    )}
                  </div>
                  <div>
                    <div className="font-medium">
                      {accessModal.creator?.employeeName}
                    </div>
                    <div className="text-[0.75vw] text-gray-600">
                      {accessModal.creator?.department}
                    </div>
                  </div>
                  <span className="ml-auto px-[0.7vw] py-[0.2vw] bg-blue-100 text-blue-800 rounded-full text-[0.75vw] font-medium">
                    Owner
                  </span>
                </div>
              </div>

              <div className="overflow-y-auto p-[1.2vw] space-y-[1vw]">
                {accessModal.showTransferSelection && (
                  <div className="mt-[0.5vw] p-[0.7vw] bg-orange-50 rounded-lg border border-orange-200">
                    <p className="text-[0.75vw] text-orange-800 mb-[0.5vw] font-medium">
                      Select new owner:
                    </p>
                    <div className="space-y-2 max-h-[15vh] overflow-y-auto">
                      {teamHeads
                        .filter((head) => head._id !== currentUserId)
                        .map((head) => (
                          <div
                            key={head._id}
                            className="flex items-center justify-between p-[0.5vw] bg-white rounded-lg hover:bg-orange-100 transition-colors cursor-pointer"
                            onClick={() =>
                              handleTransferOwnership(
                                accessModal.clientId,
                                head._id,
                              )
                            }
                          >
                            <div className="flex items-center space-x-[0.6vw]">
                              <div className="relative w-[2vw] h-[2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                                {head.profile ? (
                                  <>
                                    <img
                                      src={`${
                                        import.meta.env.VITE_API_BASE_URL
                                      }${head.profile}`}
                                      alt={head.employeeName}
                                      className="w-full h-full object-cover rounded-full"
                                      onError={(e) => {
                                        e.target.style.display = "none";
                                        e.target.nextSibling.classList.remove(
                                          "hidden",
                                        );
                                      }}
                                    />
                                    <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.8vw]">
                                      {head.employeeName
                                        ?.charAt(0)
                                        ?.toUpperCase() || "?"}
                                    </div>
                                  </>
                                ) : (
                                  head.employeeName?.charAt(0)?.toUpperCase() ||
                                  "U"
                                )}
                              </div>
                              <div>
                                <div className="font-medium text-[0.8vw]">
                                  {head.employeeName}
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
                {accessModal.currentAccess.length > 0 && (
                  <div>
                    <h3 className="text-[0.95vw] font-medium mb-[0.9vw]">
                      Current Access
                    </h3>
                    <div className="space-y-2">
                      {accessModal.currentAccess.map((access) => (
                        <div
                          key={access.employeeId}
                          className="flex items-center justify-between p-[0.7vw] bg-green-50 rounded-lg"
                        >
                          <div className="flex items-center space-x-[0.6vw]">
                            <div className="relative w-[2.2vw] h-[2.2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                              {access.employeeDetails?.profile ? (
                                <>
                                  <img
                                    src={`${import.meta.env.VITE_API_BASE_URL}${
                                      access.employeeDetails.profile
                                    }`}
                                    alt={access.employeeDetails.employeeName}
                                    className="w-full h-full object-cover rounded-full"
                                    onError={(e) => {
                                      e.target.style.display = "none";
                                      e.target.nextSibling.classList.remove(
                                        "hidden",
                                      );
                                    }}
                                  />
                                  <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                                    {access.employeeDetails?.employeeName
                                      ?.charAt(0)
                                      ?.toUpperCase() || "?"}
                                  </div>
                                </>
                              ) : (
                                access.employeeDetails?.employeeName
                                  ?.charAt(0)
                                  ?.toUpperCase() || "U"
                              )}
                            </div>
                            <div>
                              <div className="font-medium">
                                {access.employeeDetails?.employeeName}
                              </div>
                              <div className="text-[0.7vw] text-gray-600">
                                {access.employeeDetails?.department}
                              </div>
                              <div className="text-[0.65vw] text-gray-500">
                                Granted:{" "}
                                {new Date(
                                  access.grantedAt,
                                ).toLocaleDateString()}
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
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-[0.95vw] font-medium mb-[0.9vw]">
                    Grant Access to Admins
                  </h3>
                  {teamHeads.filter(
                    (head) =>
                      head._id !== currentUserId &&
                      !hasAccessIds.includes(head._id),
                  ).length === 0 ? (
                    <p className="text-gray-500 text-center py-4 text-[0.8vw]">
                      No Admins available for access
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {teamHeads
                        .filter(
                          (head) =>
                            head._id !== currentUserId &&
                            !hasAccessIds.includes(head._id),
                        )
                        .map((head) => (
                          <div
                            key={head._id}
                            className="flex items-center justify-between p-[0.7vw] bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                          >
                            <div className="flex items-center space-x-[0.6vw]">
                              <div className="relative w-[2.2vw] h-[2.2vw] bg-blue-500 rounded-full flex items-center justify-center text-white font-medium">
                                {head.profile ? (
                                  <>
                                    <img
                                      src={`${
                                        import.meta.env.VITE_API_BASE_URL
                                      }${head.profile}`}
                                      alt={head.employeeName}
                                      className="w-full h-full object-cover rounded-full"
                                      onError={(e) => {
                                        e.target.style.display = "none";
                                        e.target.nextSibling.classList.remove(
                                          "hidden",
                                        );
                                      }}
                                    />
                                    <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw]">
                                      {head.employeeName
                                        ?.charAt(0)
                                        ?.toUpperCase() || "?"}
                                    </div>
                                  </>
                                ) : (
                                  head.employeeName?.charAt(0)?.toUpperCase() ||
                                  "U"
                                )}
                              </div>
                              <div>
                                <div className="font-medium text-[0.85vw]">
                                  {head.employeeName}
                                </div>
                                <div className="text-[0.7vw] text-gray-600">
                                  {head.department}
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => handleGrantAccess(head._id)}
                              className="px-[0.7vw] py-[0.2vw] bg-blue-100 text-blue-700 rounded-full text-[0.75vw] font-medium hover:bg-blue-200 transition-colors flex items-center space-x-1 cursor-pointer"
                            >
                              <span>Grant</span>
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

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
          <div className="animate-spin rounded-full h-[2vw] w-[2vw] border-b-2 border-blue-600 mx-auto mb-4"></div>
        </div>
      </div>
    );
  }

  return (
    <div
      className=" font-sans bg-gray-100  text-black custom-scrollbar relative overflow-hidden rounded-[1vw]"
      style={{
        overflowY: "auto",
        maxHeight: "90%",
        minHeight: "90%",
        width: "100%",
        maxWidth: "100%",
      }}
    >
      <div>
        <div className="bg-white rounded-[1vw] overflow-hidden shadow-sm hover:shadow-lg transition-shadow duration-300">
          <div className="px-1 lg:px-2  py-[1vw]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
              <div className="flex items-center space-x-4 2xl:space-x-4 xl:space-x-3 lg:space-x-2 sm:space-x-1">
                <div className="flex rounded-lg ">
                  {["Progress", "List", "Deleted"].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => {
                        setActiveTab(tab);
                        clearAllFilters();
                        setFilter(false);
                        if (tab === "Deleted") {
                          fetchDeletedItems();
                        }
                      }}
                      className={`px-[0.7vw] py-[0.5vh]  rounded-full text-[0.9vw] w-[5vw] mr-[1vw] cursor-pointer font-medium transition-all duration-300 transform hover:scale-105 ${
                        activeTab === tab
                          ? "bg-blue-500 text-white shadow-md hover:bg-blue-600"
                          : "text-gray-600 hover:text-gray-900 bg-gray-200 hover:bg-gray-300 hover:shadow-sm"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-4 mr-5">
                  {activeTab === "Progress" && (
                    <div
                      className="w-[1.8vw] h-[1.8vw]  flex items-center justify-center rounded-full border border-gray-300 cursor-pointer hover:bg-gray-100 hover:border-gray-400 hover:shadow-md hover:scale-110 transition-all duration-200"
                      onClick={toggleAllCollapse}
                      title="Collage"
                    >
                      <img
                        src={LeftArrowIcon}
                        alt="Collapse"
                        className={`w-[1.2vw] h-[1.2vw] transition-transform duration-300 ${
                          allCollapsed ? "rotate-180" : "rotate-0"
                        }`}
                      />
                    </div>
                  )}

                  {activeTab === "Progress" && (
                    <div
                      className="w-[1.8vw] h-[1.8vw]  flex items-center justify-center rounded-full border border-gray-300 cursor-pointer hover:bg-gray-100 hover:border-gray-400 hover:shadow-md hover:scale-110 transition-all duration-200"
                      onClick={() => handleFilterOpen(!filter)}
                      title="Filter"
                    >
                      <img
                        src={FilterIcon}
                        alt="Settings"
                        className="w-[1.2vw] h-[1.2vw]"
                      />
                    </div>
                  )}

                  <div className="relative">
                    <div
                      className={`flex items-center border border-gray-300 rounded-full transition-all duration-300 overflow-hidden 
                      ${
                        showSearch
                          ? "w-[15vw] px-2"
                          : "w-[1.95vw] hover:scale-110 transition-all duration-200"
                      } 
                      cursor-pointer hover:bg-gray-100 hover:border-gray-400 hover:shadow-md`}
                      title="Search"
                    >
                      <input
                        type="text"
                        placeholder="Search by project name"
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        className={`bg-transparent outline-none text-[0.8vw] flex-1 transition-all duration-300 
                        ${
                          showSearch
                            ? "opacity-100 w-full px-2"
                            : "opacity-0 w-0"
                        }`}
                        onFocus={() => {
                          setShowSearch(true);
                          if (searchQuery) setShowSuggestions(true);
                        }}
                        onBlur={() => {
                          setTimeout(() => {
                            if (!searchQuery.trim()) {
                              setShowSearch(false);
                            }
                            setShowSuggestions(false);
                          }, 200);
                        }}
                      />

                      <div
                        className="flex items-center justify-center w-[1.8vw] h-[1.8vw]"
                        onClick={() => setShowSearch((prev) => !prev)}
                      >
                        <img
                          src={SearchIcon}
                          alt="Search"
                          className="w-[1.2vw] h-[1.2vw]"
                        />
                      </div>
                    </div>

                    {showSuggestions && searchSuggestions.length > 0 && (
                      <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg mt-1 shadow-lg z-10 max-h-40 overflow-y-auto">
                        {searchSuggestions.map((company, index) => (
                          <div
                            key={company}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                            onClick={() => {
                              setSearchQuery(company);
                              handleSearchChange(company);
                              setShowSuggestions(false);
                            }}
                          >
                            {company}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleOpenPopup(1)}
                  className="bg-[#000000e6] hover:bg-black-800 text-white px-[0.9vw] py-[0.8vh] rounded-[9999px] text-[0.8vw] flex items-center space-x-2  hover:scale-102 transition-all duration-200 cursor-pointer"
                >
                  <Plus className="w-[0.9vw] h-[0.9vw]" />
                  <span>Add Client</span>
                </button>

                <button
                  onClick={() => setIsProjectCategoryModalOpen(true)}
                  className="bg-[#000000e6] hover:bg-black-800 text-white px-[0.9vw] py-[0.8vh] rounded-[9999px] text-[0.8vw] flex items-center space-x-2  hover:scale-102 transition-all duration-200 cursor-pointer"
                >
                  <Plus className="w-[0.9vw] h-[0.9vw]" />
                  <span>Project category</span>
                </button>

                {isProjectCategoryModalOpen && (
                  <ProjectCategoryModal
                    onClose={() => setIsProjectCategoryModalOpen(false)}
                  />
                )}
              </div>
            </div>
          </div>

          {activeTab === "Progress" ? (
            <div
              className="p-[1vw] overflow-x-auto max-w-[100%]"
              style={{ paddingTop: "0px" }}
            >
              <div
                className={`flex transition-all duration-400 max-w-[100%] ${
                  allCollapsed ? "space-x-4" : "justify-between"
                }`}
              >
                {stages.map((stage, stageIndex) => (
                  <div
                    key={`stage-${stageIndex}`}
                    className={`flex-shrink-0 transition-all duration-300 ${
                      allCollapsed
                        ? "w-auto"
                        : isStageCollapsed(stageIndex)
                          ? "w-auto"
                          : "w-[23.3%]"
                    }`}
                    data-stage-index={stageIndex}
                  >
                    <div
                      style={{
                        minHeight: allCollapsed
                          ? "auto"
                          : isStageCollapsed(stageIndex)
                            ? "80px"
                            : "100%",
                      }}
                      className={`${
                        stage.color
                      } rounded-lg  p-[0.7vw] transition-all duration-400 relative ${
                        allCollapsed
                          ? "cursor-pointer h-auto"
                          : isStageCollapsed(stageIndex)
                            ? "cursor-pointer h-20 min-w-fit"
                            : `min-h-96 ${
                                dragOverStage === stageIndex &&
                                draggedItem &&
                                !isStageCollapsed(stageIndex) &&
                                isValidDropTarget(
                                  draggedItem.sourceStageIndex,
                                  stageIndex,
                                )
                                  ? "border-blue-500 border-dashed bg-blue-50"
                                  : ""
                              }`
                      }`}
                      onDragOver={(e) =>
                        !allCollapsed &&
                        !isStageCollapsed(stageIndex) &&
                        handleDragOver(e, stageIndex)
                      }
                      onDragLeave={handleDragLeave}
                      onDrop={(e) =>
                        !allCollapsed &&
                        !isStageCollapsed(stageIndex) &&
                        handleDrop(e, stageIndex)
                      }
                      onClick={() =>
                        allCollapsed
                          ? toggleAllCollapse()
                          : isStageCollapsed(stageIndex) &&
                            toggleStageCollapse(stageIndex)
                      }
                    >
                      {allCollapsed ? (
                        <div className="flex items-center space-x-2 whitespace-nowrap">
                          <h3 className="font-semibold text-gray-800 flex items-center space-x-2">
                            <span className="text-[1vw]">{stage.name}</span>
                            <span className="bg-gray-200 text-gray-700 text-[0.6vw] px-[0.5vw] py-[0.2vw] rounded-full">
                              {stage.count}
                            </span>
                          </h3>
                          <img
                            src={Collage}
                            alt="Expand"
                            className="inline w-auto h-[1.4vw] 2xl:w-auto 2xl:h-6 bg-white rounded cursor-pointer hover:bg-gray-100 hover:scale-110 transition-all duration-200 rotate-180"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleAllCollapse();
                            }}
                          />
                        </div>
                      ) : isStageCollapsed(stageIndex) ? (
                        <div className="flex items-center justify-center space-x-2 whitespace-nowrap h-full">
                          <h3 className="font-semibold text-gray-800 flex items-center space-x-2">
                            <span className="text-[1vw]">{stage.name}</span>
                            <span className="bg-gray-200 text-gray-700 text-[0.6vw] px-[0.5vw] py-[0.2vw] rounded-full">
                              {stage.count}
                            </span>
                          </h3>
                          <img
                            src={Collage}
                            alt="Expand"
                            className="inline w-auto h-[1.4vw] 2xl:w-auto 2xl:h-6 bg-white rounded cursor-pointer hover:bg-gray-100 hover:scale-110 transition-all duration-200 rotate-180"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleStageCollapse(stageIndex);
                            }}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between mb-4 ">
                            <h3 className="font-semibold text-gray-800 flex items-center space-x-2 text-2xl">
                              <span className="text-[1vw]">{stage.name}</span>
                              <span className="bg-gray-200 text-gray-700 text-[0.6vw] px-[0.5vw] py-[0.2vw] rounded-full">
                                {stage.count}
                              </span>
                            </h3>

                            <img
                              src={Collage}
                              alt="Collapse"
                              className="inline w-auto h-[1.4vw] bg-white rounded cursor-pointer hover:bg-gray-100 hover:scale-110 transition-all duration-200"
                              onClick={() => toggleStageCollapse(stageIndex)}
                            />
                          </div>

                          <div className="space-y-3 min-h-[72vh] max-h-[72vh] overflow-y-auto cards-container transition-all duration-300">
                            {stage.items.map((item, itemIndex) => (
                              <React.Fragment key={`${item.id}-${itemIndex}`}>
                                {dragOverStage === stageIndex &&
                                  draggedItem &&
                                  dragOverPosition === itemIndex &&
                                  isValidDropTarget(
                                    draggedItem.sourceStageIndex,
                                    stageIndex,
                                  ) && (
                                    <div className="bg-blue-50 border-[0.16vw] border-blue-400 border-dashed rounded-lg p-[0.5vw] opacity-70">
                                      <div className="h-[2.5vw] flex items-center justify-center">
                                        <span className="text-blue-500 font-medium text-[0.9vw]">
                                          Drop here
                                        </span>
                                      </div>
                                    </div>
                                  )}

                                <div
                                  className={`bg-white rounded-lg border border-gray-200 p-4 hover:shadow-xl hover:border-blue-200 hover:-translate-y-1 transition-all duration-200 drag-card ${
                                    draggedItem?.item === item
                                      ? "opacity-30 transform scale-95"
                                      : ""
                                  } ${
                                    canUserDragCard(item)
                                      ? "cursor-grab active:cursor-grabbing"
                                      : "cursor-not-allowed opacity-75"
                                  }`}
                                  draggable={canUserDragCard(item)}
                                  onDragStart={(e) =>
                                    handleDragStart(e, item, stageIndex)
                                  }
                                  onDragEnd={handleDragEnd}
                                  onTouchStart={(e) =>
                                    handleTouchStart(e, item, stageIndex)
                                  }
                                  onTouchMove={
                                    canUserDragCard(item)
                                      ? handleTouchMove
                                      : undefined
                                  }
                                  onTouchEnd={
                                    canUserDragCard(item)
                                      ? handleTouchEnd
                                      : undefined
                                  }
                                  style={{
                                    touchAction:
                                      isDragging && canUserDragCard(item)
                                        ? "none"
                                        : "auto",
                                    userSelect:
                                      isDragging && canUserDragCard(item)
                                        ? "none"
                                        : "auto",
                                  }}
                                  title={
                                    canUserDragCard(item)
                                      ? "Drag to move card"
                                      : "You can only move your own cards"
                                  }
                                >
                                  <div className="flex items-center justify-between mb-2 ">
                                    <div className="flex items-center space-x-2 2xl:space-x-2">
                                      <span className="text-[0.8vw] font-medium text-gray-600 flex items-center">
                                        <img
                                          src={CardDot}
                                          alt="Open"
                                          className="inline h-[0.7vw] w-[0.7vw]  mr-2"
                                        />
                                        {item.id}
                                      </span>
                                      {item.src && (
                                        <div className=" flex items-center h-[1.6vh] w-auto relative justify-center inline hover:scale-110 transition-transform duration-200">
                                          <img
                                            src={item.src}
                                            alt="Logo"
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                              e.target.style.display = "none";
                                            }}
                                          />
                                        </div>
                                      )}
                                    </div>
                                    <button
                                      className="text-blue-500 text-[0.8vw] font-medium hover:text-blue-600 hover:scale-105 transition-all duration-200 cursor-pointer"
                                      onClick={() =>
                                        handleOpenPopup(item.active, item.id)
                                      }
                                    >
                                      <img
                                        src={OpenIcon}
                                        alt="Open"
                                        className="inline w-[1.2vw] h-[1.2vw] hover:scale-110 transition-transform duration-200"
                                      />{" "}
                                      Open
                                    </button>
                                  </div>

                                  <h4 className="font-semibold text-[1vw] text-gray-900  2xl:text-gray-900 mb-1 hover:text-blue-600 transition-colors duration-200">
                                    {item.projectName} -{" "}
                                    <span className="font-medium text-[0.85vw]">
                                      {item.company}
                                    </span>
                                  </h4>

                                  {item.type && (
                                    <p className="text-[0.8vw] text-gray-600 mb-1 line-clamp-2">
                                      {item.type}
                                    </p>
                                  )}
                                  <div className="flex items-end justify-between text-xs">
                                    <div className="flex items-end space-x-1 2xl:space-x-1 min-w-0">
                                      <div className="flex-shrink-0 w-[1.3vw] h-[1.3vw] bg-orange-400 rounded-full flex items-center text-center  justify-center text-white font-medium hover:bg-orange-500 hover:scale-110 transition-all duration-200 overflow-hidden">
                                        {item.profileImg ? (
                                          <div className="relative w-full h-full  ">
                                            <img
                                              src={item.profileImg}
                                              alt={item.employeeName}
                                              className="w-full h-full rounded-full   object-cover "
                                              onError={(e) => {
                                                e.target.style.display = "none";
                                                e.target.nextSibling.style.display =
                                                  "flex";
                                              }}
                                            />
                                            <div className="hidden absolute inset-0 bg-blue-500 text-white  rounded-full  flex items-center justify-center font-medium text-[0.65vw]">
                                              {item.employeeName?.[0]?.toUpperCase() ||
                                                "?"}
                                            </div>
                                          </div>
                                        ) : (
                                          <span className="font-medium text-[0.65vw]">
                                            {item.employeeName
                                              ?.charAt(0)
                                              .toUpperCase() || "U"}
                                          </span>
                                        )}
                                      </div>

                                      <span className="flex items-center text-gray-600 truncate hover:text-gray-800 transition-colors duration-200 text-[0.8vw]">
                                        {item.employeeName}
                                      </span>
                                    </div>

                                    <div className="flex justify-end items-end gap-[0.3vw] flex-shrink-0">
                                      {canUserDragCard(item) &&
                                        !isSuperAdmin() &&
                                        item.employeeID !==
                                          getCurrentUserId() && (
                                          <img
                                            src={share}
                                            alt="Shared Access"
                                            className="inline w-[1.2vw] h-[1.2vw] hover:scale-110 transition-transform duration-200 mb-1"
                                            title="Shared Access"
                                          />
                                        )}

                                      <div className="flex flex-col justify-end items-end 2xl:space-x-2 flex-shrink-0">
                                        {item.date && (
                                          <>
                                            {item.date &&
                                              item.active != "4" && (
                                                <span className="text-black text-[0.8vw] text-right hover:text-red-600 transition-colors duration-200 pb-1 mr-auto pl-2">
                                                  Next Followup
                                                </span>
                                              )}

                                            {item.date &&
                                              item.active != "4" && (
                                                <span className="text-[#C24433] text-[0.8vw] flex items-center hover:text-red-600 transition-colors duration-200 text-right">
                                                  <img
                                                    src={TimeIcon}
                                                    alt="Open"
                                                    className="inline w-[0.8vw] h-[0.8vw] mr-1 hover:scale-110 transition-transform duration-200"
                                                  />
                                                  {item.date}
                                                </span>
                                              )}
                                          </>
                                        )}

                                        {item.projectStatus ===
                                          "On Boarded" && (
                                          <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-[0.65vw] hover:bg-green-200 hover:scale-105 transition-all duration-200 mt-[1.1vw]">
                                            Onboarded
                                          </span>
                                        )}
                                        {item.projectStatus === "Canceled" && (
                                          <span className="bg-red-100 text-red-800 px-2 py-1 rounded text-[0.65vw] hover:bg-red-200 hover:scale-105 transition-all duration-200 mt-[1.1vw]">
                                            Canceled
                                          </span>
                                        )}
                                        {item.projectStatus === "Pending" && (
                                          <span className="bg-pink-100 text-pink-800 px-2 py-1 rounded text-[0.65vw] hover:bg-pink-200 hover:scale-105 transition-all duration-200 mt-[1.1vw]">
                                            Pending
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </React.Fragment>
                            ))}

                            {dragOverStage === stageIndex &&
                              draggedItem &&
                              dragOverPosition === stage.items.length &&
                              isValidDropTarget(
                                draggedItem.sourceStageIndex,
                                stageIndex,
                              ) && (
                                <div className="bg-blue-50 border-[0.16vw] border-blue-400 border-dashed rounded-lg p-[0.5vw] opacity-70">
                                  <div className="h-[2.5vw] flex items-center justify-center">
                                    <span className="text-blue-500 font-medium text-[0.9vw]">
                                      Drop here
                                    </span>
                                  </div>
                                </div>
                              )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === "Deleted" ? (
            <div className="w-[100%] max-h-[81vh] h-[81vh] overflow-y-auto">
              {loadingDeletedItems ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-[2vw] w-[2vw] border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600 text-[0.9vw]">
                      Loading deleted items...
                    </p>
                  </div>
                </div>
              ) : deletedItems.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-gray-500 text-[0.95vw]">
                    No deleted items
                  </p>
                </div>
              ) : (
                deletedItems.map((item, index) => (
                  <div
                    key={item._id}
                    className={`flex justify-between items-center py-[0.6vw] px-[1vw] border-b border-gray-200 ${
                      index === 0 ? "border-t" : ""
                    }`}
                  >
                    <div className="flex items-center space-x-[1.7vw]">
                      <span className="px-[0.4vw] py-[0.2vw] bg-red-100 text-red-800 rounded-full font-semibold text-[0.73vw]">
                        {item.clientId}
                      </span>
                      <div className="flex items-center">
                        <div className="flex items-center space-x-2">
                          <span className="text-gray-900 text-[0.95vw] font-semibold">
                            {item.projectName} -{" "}
                            <span className="text-[0.8vw] font-medium">
                              {item.companyName}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <button
                        className="px-[0.8vw] py-[0.4vh] bg-green-100 text-green-700 rounded-full text-[0.78vw] font-medium hover:bg-green-200 transition-colors cursor-pointer"
                        onClick={() => handleRestore(item.clientId)}
                        title="Restore Project"
                      >
                        Restore
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="w-[100%] max-h-[81vh] h-[81vh] overflow-y-auto">
              {Object.entries(
                searchQuery.trim() ? filteredListCompanies : Listcompanies,
              )
                .filter(([id, data]) => {
                  if (isSuperAdmin()) return true;

                  const currentUserId = getCurrentUserId();
                  const originalItem = originalStages
                    .flatMap((stage) => stage.items)
                    .find((item) => item.id === id);
                  if (!originalItem) return false;
                  return (
                    originalItem.employeeID === currentUserId ||
                    (originalItem.accessGrantedTo &&
                      originalItem.accessGrantedTo.some(
                        (access) => access.employeeId === currentUserId,
                      ))
                  );
                })
                .sort(([aName], [bName]) => bName.localeCompare(aName))
                .map(([id, data], index) => {
                  const originalItem = originalStages
                    .flatMap((stage) => stage.items)
                    .find((item) => item.id === id);
                  const isCreator =
                    originalItem &&
                    (isSuperAdmin() ||
                      originalItem.employeeID === getCurrentUserId());

                  return (
                    <div
                      key={id}
                      className={`flex justify-between items-center py-[0.6vw] px-[1vw] border-b border-gray-200 ${
                        index === 0 ? "border-t" : ""
                      }`}
                    >
                      <div className="flex items-center space-x-[1.7vw]">
                        <span className="px-[0.4vw] py-[0.2vw] bg-blue-100 text-black rounded-full font-semibold text-[0.73vw]">
                          {id}
                        </span>
                        <div className="flex items-center">
                          <div className="flex items-center space-x-2">
                            <span className="text-gray-900 text-[0.95vw] font-semibold">
                              {data.projectName} -{" "}
                              <span className="text-[0.8vw] font-medium">
                                {data.company}
                              </span>
                            </span>
                            {!isCreator && (
                              <span className="px-[0.4vw] py-[0.2vw] bg-orange-100 text-orange-800 rounded-full text-[0.6vw] font-medium">
                                Shared Access
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3">
                        {isCreator && (
                          <button
                            className="p-[0.4vw] bg-gray-100  rounded-full hover:bg-blue-200 cursor-pointer transition-colors duration-200"
                            onClick={() =>
                              handleAccessManagement(id, data.company)
                            }
                            title="Manage Access"
                          >
                            <img
                              src={Access}
                              alt="Edit"
                              className="w-[1.2vw] h-[1.2vw]"
                            />
                          </button>
                        )}

                        <button
                          className="p-[0.4vw] bg-gray-100 rounded-full hover:bg-gray-200 cursor-pointer"
                          onClick={() => handleOpenPopup(data.active, id, 1)}
                          title="Edit Details"
                        >
                          <img
                            src={Edit}
                            alt="Edit"
                            className="w-[1.2vw] h-[1.2vw]"
                          />
                        </button>

                        {isCreator && (
                          <button
                            className="p-[0.4vw] bg-gray-100 rounded-full hover:bg-red-100 cursor-pointer"
                            onClick={() =>
                              handleDelete(id, data.company, data.projectName)
                            }
                            title="Delete Project"
                          >
                            <Trash2 className="w-[1vw] h-[1vw] cursor-pointer text-red-700" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {filter && (
          <div
            className="fixed inset-0 bg-transparent z-[1]"
            onClick={() => handleFilterOpen(false)}
          />
        )}

        <div
          className={`h-fit min-h-[42%] min-w-[20%] w-[20%] bg-white border border-gray-400 absolute 2xl:top-[4.8vw] xl:top-[7.5%] right-[1%] z-[2] rounded p-[1%]  
          transform transition-all duration-300 ease-out 
          ${
            filter
              ? "translate-x-0 opacity-100 pointer-events-auto"
              : "translate-x-full opacity-0 pointer-events-none"
          }`}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h1 className="text-[0.9vw] font-semibold flex items-center">
                {" "}
                <img
                  src={FilterIcons}
                  alt="filter"
                  className="w-auto h-[0.9vw] mr-1"
                />{" "}
                Filters
              </h1>
              <button
                onClick={() => handleFilterOpen(false)}
                className="p-[0.3vw] hover:bg-gray-100 rounded-full transition-colors duration-200 cursor-pointer"
              >
                <svg
                  className="w-[1vw] h-[1vw]"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="space-y-4 w-full">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterOptions.todayFollowups}
                  onChange={(e) =>
                    handleFilterChange("todayFollowups", e.target.checked)
                  }
                  className="w-[0.9vw] h-[0.9vw] text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-[0.80vw] font-medium text-gray-700">
                  Today Followups
                </span>
              </label>

              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterOptions.missedFollowups}
                  onChange={(e) =>
                    handleFilterChange("missedFollowups", e.target.checked)
                  }
                  className="w-[0.9vw] h-[0.9vw] text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-[0.80vw] font-medium text-gray-700">
                  Missed Followups
                </span>
              </label>

              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterOptions.yourFollowups}
                  onChange={(e) =>
                    handleFilterChange("yourFollowups", e.target.checked)
                  }
                  className="w-[0.9vw] h-[0.9vw] text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-[0.80vw] font-medium text-gray-700">
                  Your Followups
                </span>
              </label>

              <div>
                <label className="block text-[0.8vw] font-medium text-gray-800 mb-2">
                  Select Followup Date
                </label>
                <input
                  type="date"
                  value={filterOptions.selectedDate}
                  onChange={(e) =>
                    handleFilterChange("selectedDate", e.target.value)
                  }
                  className="w-full p-[0.4vw] text-[0.8vw] border border-gray-300 rounded-[0.5vw] focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {(filterOptions.todayFollowups ||
                filterOptions.missedFollowups ||
                filterOptions.selectedDate ||
                filterOptions.yourFollowups) && (
                <h1
                  className="text-[0.8vw] font-semibold flex items-center cursor-pointer absolute right-[8%] bottom-[5%]"
                  onClick={() => clearAllFilters("button")}
                >
                  {" "}
                  <img
                    src={ClearFilter}
                    alt="filter"
                    className="w-auto h-[0.9vw] mr-1"
                  />
                  Clear All Filters
                </h1>
              )}
            </div>
          </div>
        </div>
      </div>
      <AccessManagementModal />
      {/* Delete Modal Component */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/25 backdrop-blur-[0.1px] z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Delete Project
                </h2>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {!deleteModalData.deleteType ? (
                <>
                  <p className="text-gray-600 mb-6">
                    Choose how you want to delete{" "}
                    <strong>{deleteModalData.projectName}</strong>:
                  </p>
                  <div className="space-y-3">
                    <button
                      onClick={() =>
                        setDeleteModalData((prev) => ({
                          ...prev,
                          deleteType: "soft",
                        }))
                      }
                      className="w-full p-4 text-left border border-yellow-300 rounded-lg hover:bg-yellow-50 transition-colors"
                    >
                      <h3 className="font-semibold text-gray-900">
                        Mark as Inactive
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        Hide from all the pages except Analytics, Can be
                        restored later.
                      </p>
                    </button>
                    <button
                      onClick={() =>
                        setDeleteModalData((prev) => ({
                          ...prev,
                          deleteType: "hard",
                        }))
                      }
                      className="w-full p-4 text-left border border-red-300 rounded-lg hover:bg-red-50 transition-colors"
                    >
                      <h3 className="font-semibold text-gray-900">
                        Permanently Delete
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        Completely remove all data. This cannot be undone.
                      </p>
                    </button>
                  </div>
                </>
              ) : deleteModalData.deleteType === "soft" ? (
                <>
                  <p className="text-gray-600 mb-6">
                    This will mark{" "}
                    <strong>{deleteModalData.projectName}</strong> as inactive.
                    You can restore it later from the "Deleted" tab.
                  </p>
                  <div className="flex space-x-3">
                    <button
                      onClick={() =>
                        setDeleteModalData((prev) => ({
                          ...prev,
                          deleteType: null,
                        }))
                      }
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleSoftDelete}
                      className="flex-1 px-4 py-2 bg-yellow-500 text-white rounded-lg font-medium hover:bg-yellow-600 transition-colors"
                    >
                      Mark as Inactive
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-gray-600 mb-4">
                    <strong>Warning:</strong> This will permanently delete all
                    data for <strong>{deleteModalData.projectName}</strong>.
                    This action cannot be undone.
                  </p>
                  <p className="text-gray-600 mb-4">
                    Type the project name exactly to confirm:
                  </p>
                  <input
                    type="text"
                    placeholder={deleteModalData.projectName}
                    value={deleteModalData.confirmationText}
                    onChange={(e) =>
                      setDeleteModalData((prev) => ({
                        ...prev,
                        confirmationText: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <div className="flex space-x-3">
                    <button
                      onClick={() =>
                        setDeleteModalData((prev) => ({
                          ...prev,
                          deleteType: null,
                          confirmationText: "",
                        }))
                      }
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleHardDelete}
                      disabled={
                        deleteModalData.confirmationText !==
                        deleteModalData.projectName
                      }
                      className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg font-medium hover:bg-red-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      Permanently Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ActivityMainPage;
