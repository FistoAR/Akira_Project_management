import { useState, useEffect } from "react";
import {
  X,
  TrendingUp,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Edit2,
  Calendar,
  DollarSign,
} from "lucide-react";
import { useNotification } from "../NotificationContext";
import { useConfirm } from "../ConfirmContext";
import { Trash2 } from "lucide-react";

export default function ROIRequestModal({
  isOpen,
  onClose,
  projectId,
  employeeId,
}) {
  const [formData, setFormData] = useState({
    initialBudget: "",
    plannedCost: "",
    actualCost: "",
    totalBudget: "",
    roiPeriod: "",
    actualRoi: "",
    remarks: "",
  });

  const { notify } = useNotification();
  const confirm = useConfirm();

  const [roiData, setRoiData] = useState(null);
  const [showPrevious, setShowPrevious] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState("INR");
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);
  const [expandedDates, setExpandedDates] = useState({});
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState("form");
  const [employeeDetails, setEmployeeDetails] = useState({});
  const [historyEmployeeDetails, setHistoryEmployeeDetails] = useState({});

  useEffect(() => {
    if (isOpen && projectId) {
      fetchRoiData();
    }
  }, [isOpen, projectId]);

  const fetchEmployeeDetails = async (employeeIds, isHistory = false) => {
    try {
      const uniqueIds = [...new Set(employeeIds)];
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/ReturnInvestment/bulk`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employeeIds: uniqueIds }),
        }
      );
      const result = await response.json();

      if (result.success) {
        const detailsMap = {};
        result.data.forEach((emp) => {
          detailsMap[emp._id] = emp;
        });

        if (isHistory) {
          setHistoryEmployeeDetails(detailsMap);
        } else {
          setEmployeeDetails(detailsMap);
        }
      }
    } catch (err) {
      console.error("Error fetching employee details:", err);
    }
  };

  useEffect(() => {
    if (roiData?.ReturnOfInvestment?.finalized?.actualRoi?.length > 0) {
      const employeeIds = roiData.ReturnOfInvestment.finalized.actualRoi.map(
        (entry) => entry.employeeId
      );
      fetchEmployeeDetails(employeeIds);
    }
  }, [roiData]);

  useEffect(() => {
    if (roiData?.ReturnOfInvestment?.history?.length > 0) {
      const employeeIds = new Set();

      roiData.ReturnOfInvestment.history.forEach((entry) => {
        if (entry.updatedBy) {
          employeeIds.add(entry.updatedBy);
        }
        if (entry.createdBy) {
          employeeIds.add(entry.createdBy);
        }
      });

      if (employeeIds.size > 0) {
        fetchEmployeeDetails(Array.from(employeeIds), true);
      }
    }
  }, [roiData]);

  const fetchRoiData = async () => {
    setFetchLoading(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/ReturnInvestment/${projectId}`
      );
      const result = await response.json();

      if (result.success && result.data) {
        setRoiData(result.data);
        setSelectedCurrency(result.data.costType || "INR");

        const finalized = result.data.ReturnOfInvestment?.finalized;

        const initialBudget = result.data.initialBudget || finalized?.initialBudget || "0.00";
        const plannedCost = result.data.totalTaskActivityBudget || finalized?.plannedCost || "0.00";
        const actualCost = result.data.totalReportedBudget || finalized?.actualCost || "0.00";
        const totalBudget = result.data.calculatedTotalBudget || finalized?.totalBudget || "0.00";

        if (finalized && finalized.totalBudget) {
          setIsDisabled(true);
          setFormData({
            initialBudget: initialBudget,
            plannedCost: plannedCost,
            actualCost: actualCost,
            totalBudget: totalBudget,
            roiPeriod: finalized.roiPeriod,
            actualRoi: "",
            remarks: "",
          });
        } else {
          setIsDisabled(false);
          setFormData({
            initialBudget: initialBudget,
            plannedCost: plannedCost,
            actualCost: actualCost,
            totalBudget: totalBudget,
            roiPeriod: "",
            actualRoi: "",
            remarks: "",
          });
        }
      }
    } catch (err) {
      console.error("Error fetching ROI data:", err);
    } finally {
      setFetchLoading(false);
    }
  };


  const calculateMonthlyReturn = () => {
    if (!formData.totalBudget || !formData.roiPeriod) {
      return "0.00";
    }
    const monthlyReturn =
      parseFloat(formData.totalBudget) / parseInt(formData.roiPeriod);
    return monthlyReturn.toFixed(2);
  };

  const calculateProfitLoss = () => {
    if (!formData.totalBudget || !formData.actualRoi || !formData.roiPeriod) {
      return { percentage: 0, isProfit: true };
    }

    const totalBudget = parseFloat(formData.totalBudget);
    const monthlyExpectedReturn = totalBudget / parseInt(formData.roiPeriod);
    const currentActualReturn = parseFloat(formData.actualRoi);

    const currentMonth = getActualReturnsCount() + 1;

    const cumulativeExpectedReturn = monthlyExpectedReturn * currentMonth;

    const finalized = roiData?.ReturnOfInvestment?.finalized;
    let previousActualReturns = 0;
    if (finalized?.actualRoi) {
      previousActualReturns = finalized.actualRoi.reduce(
        (sum, entry) => sum + parseFloat(entry.amount || 0),
        0
      );
    }
    const cumulativeActualReturn = previousActualReturns + currentActualReturn;

    const difference = cumulativeActualReturn - cumulativeExpectedReturn;
    const percentage = (difference / cumulativeExpectedReturn) * 100;

    return {
      percentage: Math.abs(percentage).toFixed(2),
      isProfit: cumulativeActualReturn >= cumulativeExpectedReturn,
      cumulativeExpected: cumulativeExpectedReturn.toFixed(2),
      cumulativeActual: cumulativeActualReturn.toFixed(2),
      currentMonth: currentMonth,
    };
  };

  const getActualReturnsCount = () => {
    const finalized = roiData?.ReturnOfInvestment?.finalized;
    if (!finalized || !finalized.actualRoi) return 0;
    return finalized.actualRoi.length;
  };

  const isRoiPeriodComplete = () => {
    const period = parseInt(formData.roiPeriod);
    const actualCount = getActualReturnsCount();
    return period > 0 && actualCount >= period;
  };

  const canAddReturnThisMonth = () => {
    const finalized = roiData?.ReturnOfInvestment?.finalized;
    if (
      !finalized ||
      !finalized.actualRoi ||
      finalized.actualRoi.length === 0
    ) {
      return true;
    }

    const lastEntry = finalized.actualRoi[finalized.actualRoi.length - 1];
    const lastEntryDate = new Date(lastEntry.createdAt);
    const currentDate = new Date();

    const lastMonth = lastEntryDate.getMonth();
    const lastYear = lastEntryDate.getFullYear();
    const currentMonth = currentDate.getMonth();
    const currentYear = currentDate.getFullYear();

    return !(lastMonth === currentMonth && lastYear === currentYear);
  };

  const hasReturnForCurrentMonth = () => {
    const finalized = roiData?.ReturnOfInvestment?.finalized;
    if (
      !finalized ||
      !finalized.actualRoi ||
      finalized.actualRoi.length === 0
    ) {
      return false;
    }

    const lastEntry = finalized.actualRoi[finalized.actualRoi.length - 1];
    const lastEntryDate = new Date(lastEntry.createdAt);
    const currentDate = new Date();

    return (
      lastEntryDate.getMonth() === currentDate.getMonth() &&
      lastEntryDate.getFullYear() === currentDate.getFullYear()
    );
  };

  const calculateProfitLossAmount = () => {
    const planned = parseFloat(formData.plannedCost) || 0;
    const actual = parseFloat(formData.actualCost) || 0;
    return planned - actual;
  };

  const getProfitLossLabel = () => {
    const amount = calculateProfitLossAmount();
    if (amount > 0) return "Profit";
    if (amount < 0) return "Loss";
    return "Break-even";
  };


  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditClick = () => {
    setIsEditing(true);
  };

  const handleSubmit = async () => {
    const { totalBudget, roiPeriod, actualRoi } = formData;

    if (isEditing) {
      const actualCount = getActualReturnsCount();
      if (roiPeriod == 0) {
        notify({
          title: "Warning",
          message: "ROI period cannot be 0",
        });
        return;
      }
      if (parseInt(roiPeriod) < actualCount) {
        notify({
          title: "Warning",
          message: `ROI Period cannot be less than ${actualCount} months as ${actualCount} actual returns have already been entered.`,
        });
        return;
      }
      if (!totalBudget || !roiPeriod) {
       if (totalBudget && !roiPeriod) {
          notify({
            title: "Warning",
            message: "Please fill in ROI Period.",
          });
        }
        else {
          notify({
            title: "Warning",
            message: "Please fill in Total Budget and ROI Period.",
          });
        }
        return;
      }
    } else if (isDisabled) {
     
    } else {
      if (!totalBudget || !roiPeriod) {
        if (totalBudget && !roiPeriod) {
          notify({
            title: "Warning",
            message: "Please fill in ROI Period.",
          });
        }
        else {
          notify({
            title: "Warning",
            message: "Please fill in Total Budget and ROI Period.",
          });
        }
        return;
      }
    }

    setLoading(true);
    try {
      const requestData = {
        projectId,
        employeeId,
        ...formData,
        selectedCurrency,
        isEditing,
      };

      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/ReturnInvestment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestData),
        }
      );

      const result = await response.json();

      if (result.success) {
        const message = result.currencyOnly
          ? "Currency updated successfully!"
          : isEditing
            ? "ROI update submitted for approval!"
            : "ROI request submitted successfully!";

        notify({
          title: "Success",
          message: message,
        });
        setFormData({
          initialBudget: isDisabled && !isEditing ? formData.initialBudget : "",
          plannedCost: isDisabled && !isEditing ? formData.plannedCost : "",
          actualCost: isDisabled && !isEditing ? formData.actualCost : "",
          totalBudget: isDisabled && !isEditing ? formData.totalBudget : "",
          roiPeriod: isDisabled && !isEditing ? formData.roiPeriod : "",
          actualRoi: "",
          remarks: "",
        });
        setIsEditing(false);
        fetchRoiData();
      } else {
        notify({
          title: "Error",
          message: result.message || "Failed to submit request.",
        });
      }
    } catch (err) {
      console.error("Error submitting ROI request:", err);
      notify({
        title: "Error",
        message: "Failed to submit request. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const groupHistoryByDate = () => {
    if (!roiData?.ReturnOfInvestment?.history) return {};

    const grouped = {};
    roiData.ReturnOfInvestment.history.forEach((item) => {
      const date = new Date(item.createdAt).toLocaleDateString("en-GB");
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(item);
    });

    return grouped;
  };

  const toggleDateExpansion = (date) => {
    setExpandedDates((prev) => ({
      ...prev,
      [date]: !prev[date],
    }));
  };

  const getCurrencySymbol = (currency) => {
    const symbols = {
      INR: "₹",
      USD: "$",
      EUR: "€",
      GBP: "£",
      JPY: "¥",
    };
    return symbols[currency] || currency;
  };

  const getNoteMessage = () => {
    if (!roiData) {
      return "This is your first ROI submission. Enter the total budget and expected ROI period to get started. Your request will be sent to the super admin for approval.";
    }

    if (!isDisabled) {
      return "You have ROI history. Fill in the details to submit a new request for super admin approval.";
    }

    if (isRoiPeriodComplete()) {
      return "All expected returns for this ROI period have been recorded. The actual return entry is now closed.";
    }

    if (!canAddReturnThisMonth() && hasReturnForCurrentMonth()) {
      return "Actual return for this month has been successfully recorded. You can add the next return from the beginning of next month.";
    }

    if (isEditing) {
      return "The new budget and ROI period have been submitted as a request to the super admin. Once accepted, it will be locked as finalised.";
    }

    return "Your ROI has been finalized by admin. The Total Budget and ROI Period are locked.";
  };

  const handleDeleteHistory = async (historyId) => {
    const ok = await confirm({
      type: "error",
      title: `Are you sure you want to delete this request?`,
      message: "This action cannot be undone.\nAre you sure?",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
    });

    if (!ok) return;

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL
        }/ReturnInvestment/${projectId}/history/${historyId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        }
      );

      const result = await response.json();

      if (result.success) {
        notify({
          title: "Success",
          message: "Request deleted successfully!",
        });
        fetchRoiData();
      } else {
        notify({
          title: "Error",
          message: result.message || "Failed to delete request.",
        });
      }
    } catch (err) {
      console.error("Error deleting history:", err);
      notify({
        title: "Error",
        message: "Failed to delete request. Please try again.",
      });
    }
  };

  const isAcceptedStatus = roiData?.ReturnOfInvestment?.history?.some(
    (item) => item.status === "accepted"
  );

  const profitLoss = calculateProfitLoss();
  const hasHistory = roiData?.ReturnOfInvestment?.history?.length > 0;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/25 backdrop-blur-sm flex items-center justify-center z-50"
      style={{ padding: "1vw " }}
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-[1vw] w-full max-w-[55vw] shadow-xl max-h-[70vh] flex flex-col ${isDisabled ? "min-h-[59vh]" : ""
          } overflow-hidden`}
        style={{ padding: "0.8vw 1.2vw" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex justify-between items-center h-[80%]"
          style={{ marginBottom: "0.5vw" }}
        >
          <div className="flex items-center" style={{ gap: "0.6vw" }}>
            <TrendingUp
              className="text-blue-600"
              style={{ width: "1.5vw", height: "1.5vw" }}
            />

            <h3 className="font-semibold" style={{ fontSize: "1.2vw" }}>
              Return of Investment
            </h3>
          </div>

          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition hover:bg-gray-200 rounded-full cursor-pointer"
            style={{ padding: "0.5vw" }}
          >
            <X style={{ width: "1.5vw", height: "1.5vw" }} />
          </button>
        </div>

        {fetchLoading ? (
          <div
            className="flex justify-center items-center"
            style={{ paddingTop: "3vw", paddingBottom: "3vw" }}
          >
            <div
              className="animate-spin rounded-full border-b-2 border-blue-600"
              style={{ width: "2vw", height: "2vw" }}
            ></div>
          </div>
        ) : !showPrevious ? (
          <div className="h-[43vh] pb-[0.2vw] relative">
            {isDisabled && getActualReturnsCount() > 0 && (
              <div
                className="flex h-[2vw] border-b border-gray-200"
                style={{ marginBottom: "1vw" }}
              >
                <button
                  onClick={() => setActiveTab("form")}
                  className={`flex items-center transition cursor-pointer ${activeTab === "form"
                    ? "border-b-2 border-blue-600 text-blue-600"
                    : "text-gray-500 hover:text-gray-700"
                    }`}
                  style={{
                    padding: "0.6vw 1.2vw",
                    gap: "0.4vw",
                    fontSize: "0.85vw",
                  }}
                >
                  <DollarSign style={{ width: "1vw", height: "1vw" }} />
                  ROI Form
                </button>

                <button
                  onClick={() => setActiveTab("actual")}
                  className={`flex items-center transition cursor-pointer ${activeTab === "actual"
                    ? "border-b-2 border-blue-600 text-blue-600"
                    : "text-gray-500 hover:text-gray-700"
                    }`}
                  style={{
                    padding: "0.6vw 1.2vw",
                    gap: "0.4vw",
                    fontSize: "0.85vw",
                  }}
                >
                  <Calendar style={{ width: "1vw", height: "1vw" }} />

                  Actual Returns ({getActualReturnsCount()})
                </button>

                <button
                  onClick={() => setActiveTab("calculations")}
                  className={`flex items-center transition cursor-pointer ${activeTab === "calculations"
                    ? "border-b-2 border-blue-600 text-blue-600"
                    : "text-gray-500 hover:text-gray-700"
                    }`}
                  style={{
                    padding: "0.6vw 1.2vw",
                    gap: "0.4vw",
                    fontSize: "0.85vw",
                  }}
                >
                  <TrendingUp style={{ width: "1vw", height: "1vw" }} />
                  Calculations
                </button>
              </div>
            )}

            {activeTab === "calculations" ? (
              <div>
                <h4
                  className="font-normal"
                  style={{ fontSize: "0.9vw", marginBottom: "0.6vw" }}
                >
                  Profit & Loss Analysis
                </h4>

                <div className="h-[15vw] overflow-y-auto pr-[0.5vw]">
                  {(() => {
                    const finalized = roiData?.ReturnOfInvestment?.finalized;
                    if (
                      !finalized ||
                      !finalized.actualRoi ||
                      finalized.actualRoi.length === 0
                    ) {
                      return null;
                    }

                    const totalBudget = parseFloat(finalized.totalBudget);
                    const roiPeriod = parseInt(finalized.roiPeriod);
                    const actualCount = finalized.actualRoi.length;

                    const totalExpected =
                      (totalBudget / roiPeriod) * actualCount;
                    const totalActual = finalized.actualRoi.reduce(
                      (sum, entry) => sum + parseFloat(entry.amount || 0),
                      0
                    );
                    const totalDifference = totalActual - totalExpected;
                    const totalPercentage =
                      (totalDifference / totalExpected) * 100;
                    const isOverallProfit = totalActual >= totalExpected;

                    return (
                      <div
                        className={`mt-[0.5vw] rounded-lg border-2 mb-[1vw] ${isOverallProfit
                          ? "bg-green-50 border-green-500"
                          : "bg-red-50 border-red-500"
                          }`}
                        style={{ padding: "0.8vw" }}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <div
                              className="font-normal text-gray-700"
                              style={{ fontSize: "0.98vw", fontWeight: "500" }}
                            >
                              Overall Performance {actualCount} of
                              {roiPeriod}
                              {" "}
                              months
                            </div>

                            <div
                              className="flex items-center mt-[0.3vw]"
                              style={{ gap: "2vw" }}
                            >
                              <div>
                                <span
                                  className="text-gray-900"
                                  style={{ fontSize: "0.75vw" }}
                                >
                                  Total Expected:
                                </span>

                                <div
                                  className="font-medium text-blue-700"
                                  style={{ fontSize: "0.9vw" }}
                                >
                                  {getCurrencySymbol(roiData.costType)}
                                  {" "}

                                  {totalExpected.toFixed(2)}
                                </div>
                              </div>

                              <div>
                                <span
                                  className="text-gray-900"
                                  style={{ fontSize: "0.75vw" }}
                                >
                                  Total Actual:
                                </span>

                                <div
                                  className="font-medium text-blue-700"
                                  style={{ fontSize: "0.9vw" }}
                                >
                                  {getCurrencySymbol(roiData.costType)}
                                  {" "}

                                  {totalActual.toFixed(2)}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div
                            className={`flex flex-col items-center justify-center rounded-lg ${isOverallProfit
                              ? "bg-green-100 border-2 border-green-500"
                              : "bg-red-100 border-2 border-red-500"
                              }`}
                            style={{ padding: "0.6vw 1vw" }}
                          >
                            <div
                              className="flex items-center"
                              style={{ gap: "1vw" }}
                            >
                              <div className="flex items-center gap-[0.3vw]">
                                {isOverallProfit ? (
                                  <ArrowUp
                                    style={{ width: "1.5vw", height: "1.5vw" }}
                                    className="text-green-600"
                                  />
                                ) : (
                                  <ArrowDown
                                    style={{ width: "1.5vw", height: "1.5vw" }}
                                    className="text-red-600"
                                  />
                                )}

                                <span
                                  className={`font-bold ${isOverallProfit
                                    ? "text-green-600"
                                    : "text-red-600"
                                    }`}
                                  style={{ fontSize: "1.1vw" }}
                                >
                                  {Math.abs(totalPercentage).toFixed(2)}%
                                </span>
                              </div>

                              <div
                                className={`font-bold ${isOverallProfit
                                  ? "text-green-600"
                                  : "text-red-600"
                                  }`}
                                style={{
                                  fontSize: "0.98vw",
                                  marginTop: "0.2vw",
                                }}
                              >
                                {isOverallProfit ? "+" : ""}

                                {getCurrencySymbol(roiData.costType)}
                                {" "}

                                {totalDifference.toFixed(2)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {(() => {
                    const finalized = roiData?.ReturnOfInvestment?.finalized;
                    if (
                      !finalized ||
                      !finalized.actualRoi ||
                      finalized.actualRoi.length === 0
                    ) {
                      return (
                        <div className="flex items-center justify-center h-full">
                          <div
                            className="text-center text-gray-500"
                            style={{ fontSize: "0.9vw" }}
                          >
                            No actual returns recorded yet
                          </div>
                        </div>
                      );
                    }

                    const totalBudget = parseFloat(finalized.totalBudget);
                    const roiPeriod = parseInt(finalized.roiPeriod);
                    const monthlyExpected = totalBudget / roiPeriod;

                    let cumulativeExpected = 0;
                    let cumulativeActual = 0;

                    return finalized.actualRoi.map((entry, idx) => {
                      const month = idx + 1;
                      cumulativeExpected += monthlyExpected;
                      cumulativeActual += parseFloat(entry.amount || 0);

                      const difference = cumulativeActual - cumulativeExpected;
                      const percentage =
                        (difference / cumulativeExpected) * 100;
                      const isProfit = cumulativeActual >= cumulativeExpected;

                      return (
                        <div
                          key={idx}
                          className="border border-gray-400 rounded-lg bg-white mb-[0.7vw]"
                          style={{ padding: "0.8vw" }}
                        >
                          <div className="flex items-center justify-between mb-[0.5vw]">
                            <div
                              className="flex items-center"
                              style={{ gap: "0.5vw" }}
                            >
                              <span
                                className="font-semibold text-gray-700"
                                style={{ fontSize: "0.95vw" }}
                              >
                                Month {month}
                              </span>

                              <span
                                className="text-gray-500"
                                style={{ fontSize: "0.75vw" }}
                              >
                                {new Date(entry.createdAt).toLocaleDateString(
                                  "en-IN",
                                  {
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </span>
                            </div>

                            <div
                              className="text-gray-600"
                              style={{ fontSize: "0.75vw" }}
                            >
                              Entry {idx + 1} of
                              {roiPeriod}
                            </div>
                          </div>

                          <div
                            className="bg-blue-50 border border-blue-200 rounded-lg mb-[0.5vw]"
                            style={{ padding: "0.5vw 0.7vw" }}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <span
                                  className="text-gray-600"
                                  style={{ fontSize: "0.7vw" }}
                                >
                                  Total Budget:
                                </span>

                                <div
                                  className="font-semibold text-blue-700"
                                  style={{ fontSize: "0.85vw" }}
                                >
                                  {getCurrencySymbol(roiData.costType)}
                                  {" "}

                                  {totalBudget.toFixed(2)}
                                </div>
                              </div>

                              <div className="text-center">
                                <span
                                  className="text-gray-600"
                                  style={{ fontSize: "0.7vw" }}
                                >
                                  ROI Period:
                                </span>

                                <div
                                  className="font-semibold text-blue-700"
                                  style={{ fontSize: "0.85vw" }}
                                >
                                  {roiPeriod} months
                                </div>
                              </div>

                              <div className="text-right">
                                <span
                                  className="text-gray-600"
                                  style={{ fontSize: "0.7vw" }}
                                >
                                  Monthly Expected:
                                </span>

                                <div
                                  className="font-semibold text-blue-700"
                                  style={{ fontSize: "0.85vw" }}
                                >
                                  {getCurrencySymbol(roiData.costType)}
                                  {" "}

                                  {monthlyExpected.toFixed(2)}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div
                            className="bg-gray-50 border border-gray-300 rounded-lg mb-[0.5vw]"
                            style={{ padding: "0.5vw 0.7vw" }}
                          >
                            <span
                              className="text-gray-600"
                              style={{ fontSize: "0.7vw" }}
                            >
                              Received Actual Monthly ROI:
                            </span>

                            <div
                              className="font-bold text-gray-800"
                              style={{ fontSize: "1vw", marginTop: "0.1vw" }}
                            >
                              {getCurrencySymbol(roiData.costType)}
                              {" "}

                              {parseFloat(entry.amount).toFixed(2)}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-[0.5vw] mb-[0.5vw]">
                            <div
                              className="bg-purple-50 border border-purple-200 rounded-lg"
                              style={{ padding: "0.5vw 0.7vw" }}
                            >
                              <span
                                className="text-gray-600"
                                style={{ fontSize: "0.7vw" }}
                              >
                                Cumulative Expected:
                              </span>

                              <div
                                className="font-semibold text-purple-700"
                                style={{ fontSize: "0.9vw" }}
                              >
                                {getCurrencySymbol(roiData.costType)}
                                {" "}

                                {cumulativeExpected.toFixed(2)}
                              </div>
                            </div>

                            <div
                              className="bg-purple-50 border border-purple-200 rounded-lg"
                              style={{ padding: "0.5vw 0.7vw" }}
                            >
                              <span
                                className="text-gray-600"
                                style={{ fontSize: "0.7vw" }}
                              >
                                Cumulative Actual:
                              </span>

                              <div
                                className="font-semibold text-purple-700"
                                style={{ fontSize: "0.9vw" }}
                              >
                                {getCurrencySymbol(roiData.costType)}
                                {" "}

                                {cumulativeActual.toFixed(2)}
                              </div>
                            </div>
                          </div>

                          <div
                            className={`rounded-lg border-2 flex items-center justify-between ${isProfit
                              ? "bg-green-50 border-green-300"
                              : "bg-red-50 border-red-300"
                              }`}
                            style={{ padding: "0.6vw 0.8vw" }}
                          >
                            <div>
                              <div
                                className="text-gray-600"
                                style={{ fontSize: "0.7vw" }}
                              >
                                {isProfit ? "Profit" : "Loss"} Amount:
                              </div>

                              <div
                                className={`font-bold ${isProfit ? "text-green-700" : "text-red-700"
                                  }`}
                                style={{ fontSize: "1vw" }}
                              >
                                {isProfit ? "+" : ""}

                                {getCurrencySymbol(roiData.costType)}
                                {" "}

                                {Math.abs(difference).toFixed(2)}
                              </div>
                            </div>

                            <div
                              className={`flex items-center rounded-full ${isProfit ? "bg-green-100" : "bg-red-100"
                                }`}
                              style={{ padding: "0.4vw 0.8vw", gap: "0.4vw" }}
                            >
                              {isProfit ? (
                                <ArrowUp
                                  style={{ width: "1.3vw", height: "1.3vw" }}
                                  className="text-green-700"
                                />
                              ) : (
                                <ArrowDown
                                  style={{ width: "1.3vw", height: "1.3vw" }}
                                  className="text-red-700"
                                />
                              )}

                              <span
                                className={`font-bold ${isProfit ? "text-green-700" : "text-red-700"
                                  }`}
                                style={{ fontSize: "1vw" }}
                              >
                                {Math.abs(percentage).toFixed(2)}%
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            ) : activeTab === "form" ? (
              <div className="h-[18vw] overflow-y-auto">
                {(isEditing || !isDisabled) && (
                  <div
                    className="flex items-center"
                    style={{ gap: "0.6vw", marginBottom: "1vw" }}
                  >
                    <label
                      className="font-medium"
                      style={{ fontSize: "0.85vw" }}
                    >
                      Select currency:
                    </label>

                    <select
                      value={selectedCurrency}
                      onChange={(e) => setSelectedCurrency(e.target.value)}
                      disabled={isDisabled && !isEditing}
                      className="bg-gray-200 text-gray-700 rounded-full outline-none disabled:opacity-50 cursor-pointer"
                      style={{ padding: "0.3vw 0.2vw", fontSize: "0.8vw" }}
                    >
                      <option value="INR">₹ INR</option>

                      <option value="USD">$ USD</option>

                      <option value="EUR">€ EUR</option>

                      <option value="GBP">£ GBP</option>

                      <option value="JPY">¥ JPY</option>
                    </select>
                  </div>
                )}

                <div
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                  style={{ gap: "1vw" }}
                >
                  <div className="flex flex-col">
                    <label
                      className="font-semibold"
                      style={{ fontSize: "0.85vw", marginBottom: "0.5vw" }}
                    >
                      Budget 1 (Initial Budget) <span className="text-red-500">*</span>
                    </label>

                    <div
                      className={`flex items-center border rounded-full overflow-hidden border-gray-400 bg-blue-50 border-blue-200`}
                    >
                      <span
                        className={`font-medium bg-blue-100 text-blue-700`}
                        style={{ padding: "0.4vw 0.6vw", fontSize: "1vw" }}
                      >
                        {getCurrencySymbol(selectedCurrency)}
                      </span>

                      <input
                        name="initialBudget"
                        value={formData.initialBudget}
                        type="number"
                        disabled={true}
                        placeholder="0.00"
                        className={`flex-1 outline-none placeholder:text-gray-400 bg-blue-50 text-blue-700 font-medium`}
                        style={{ padding: "0.5vw 0.8vw", fontSize: "0.85vw" }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col">
                    <label
                      className="font-semibold"
                      style={{ fontSize: "0.85vw", marginBottom: "0.5vw" }}
                    >
                      Budget 2 (Task & Activity Budget) <span className="text-red-500">*</span>
                    </label>

                    <div
                      className={`flex items-center border rounded-full overflow-hidden border-gray-400 bg-blue-50 border-blue-200`}
                    >
                      <span
                        className={`font-medium bg-blue-100 text-blue-700`}
                        style={{ padding: "0.4vw 0.6vw", fontSize: "1vw" }}
                      >
                        {getCurrencySymbol(selectedCurrency)}
                      </span>

                      <input
                        name="plannedCost"
                        value={formData.plannedCost}
                        type="number"
                        disabled={true}
                        placeholder="0.00"
                        className={`flex-1 outline-none placeholder:text-gray-400 bg-blue-50 text-blue-700 font-medium`}
                        style={{ padding: "0.5vw 0.8vw", fontSize: "0.85vw" }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col">
                    <label
                      className="font-semibold"
                      style={{ fontSize: "0.85vw", marginBottom: "0.5vw" }}
                    >
                      Budget 3 (Report Budget) <span className="text-red-500">*</span>
                    </label>

                    <div
                      className={`flex items-center border rounded-full overflow-hidden border-gray-400 bg-blue-50 border-blue-200`}
                    >
                      <span
                        className={`font-medium bg-blue-100 text-blue-700`}
                        style={{ padding: "0.4vw 0.6vw", fontSize: "1vw" }}
                      >
                        {getCurrencySymbol(selectedCurrency)}
                      </span>

                      <input
                        name="actualCost"
                        value={formData.actualCost}
                        type="number"
                        disabled={true}
                        placeholder="0.00"
                        className={`flex-1 outline-none placeholder:text-gray-400 bg-blue-50 text-blue-700 font-medium`}
                        style={{ padding: "0.5vw 0.8vw", fontSize: "0.85vw" }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col">
                    <label
                      className="font-semibold"
                      style={{ fontSize: "0.85vw", marginBottom: "0.5vw" }}
                    >
                      Budget 4 (Total Budget) <span className="text-red-500">*</span>
                    </label>

                    <div
                      className={`flex items-center border rounded-full overflow-hidden border-gray-400 bg-blue-50 border-blue-200`}
                    >
                      <span
                        className={`font-medium bg-blue-100 text-blue-700`}
                        style={{ padding: "0.4vw 0.6vw", fontSize: "1vw" }}
                      >
                        {getCurrencySymbol(selectedCurrency)}
                      </span>

                      <input
                        name="totalBudget"
                        value={formData.totalBudget}
                        type="number"
                        disabled={true}
                        placeholder="0.00"
                        className={`flex-1 outline-none placeholder:text-gray-400 bg-blue-50 text-blue-700 font-medium`}
                        style={{ padding: "0.5vw 0.8vw", fontSize: "0.85vw" }}
                      />
                    </div>
                  </div>

                  <div
                    className={`flex flex-col ${isAcceptedStatus && !isEditing ? "relative" : ""
                      }`}
                  >
                    <label
                      className="font-semibold"
                      style={{ fontSize: "0.85vw", marginBottom: "0.5vw" }}
                    >
                      Expected ROI Period (months){" "}

                      <span className="text-red-500">*</span>
                    </label>

                    <input
                      name="roiPeriod"
                      value={formData.roiPeriod}
                      onChange={handleChange}
                      type="number"
                      min={isEditing ? getActualReturnsCount() : 1}
                      disabled={isDisabled && !isEditing}
                      placeholder="Enter ROI period"
                      className={`border rounded-full outline-none placeholder:text-gray-400 ${isAcceptedStatus && !isEditing
                        ? "bg-blue-50 border-blue-200 text-blue-700 font-medium"
                        : "border-gray-400"
                        } ${isDisabled && !isEditing
                          ? ""
                          : "disabled:bg-gray-50 disabled:text-gray-700"
                        }`}
                      style={{ padding: "0.5vw 0.8vw", fontSize: "0.85vw" }}
                    />
                  </div>

                  <div className="flex flex-col">
                    <label
                      className="font-semibold"
                      style={{ fontSize: "0.85vw", marginBottom: "0.5vw" }}
                    >
                      Monthly Return
                    </label>

                    <div className="flex items-center border rounded-full overflow-hidden border-gray-400 bg-gray-50">
                      <span
                        className="bg-gray-100 text-gray-700 font-medium"
                        style={{ padding: "0.4vw 0.6vw", fontSize: "1vw" }}
                      >
                        {getCurrencySymbol(selectedCurrency)}
                      </span>

                      <input
                        value={calculateMonthlyReturn()}
                        type="text"
                        disabled
                        className="flex-1 outline-none bg-gray-50 text-gray-700 font-medium"
                        style={{ padding: "0.5vw 0.8vw", fontSize: "0.85vw" }}
                      />
                    </div>
                  </div>

                  {isAcceptedStatus && !isEditing && (
                    <button
                      onClick={handleEditClick}
                      className={`absolute ${getActualReturnsCount() < 1
                        ? " top-[-0.8vw] right-[0.3vw]"
                        : " top-[2.4vw]"
                        } cursor-pointer p-[2vw] w-[2vw] h-[2vw] flex justify-center items-center hover:bg-blue-100 rounded-full right-0 text-blue-600 hover:text-blue-700 transition`}
                      style={{ padding: "0.3vw" }}
                      title="Edit ROI"
                    >
                      <Edit2 style={{ width: "1.1vw", height: "1.1vw" }} />
                    </button>
                  )}

                  
                    <>
                      <div className="flex flex-col">
                        <label
                          className="font-semibold"
                          style={{
                            fontSize: "0.85vw",
                            marginBottom: "0.5vw",
                          }}
                        >
                          Monthly ROI Return{" "}
                          <span className="text-red-500">*</span>
                        </label>

                        <div className="flex items-center border rounded-full overflow-hidden border-gray-400">
                          <span
                            className="bg-gray-100 text-gray-700 font-medium"
                            style={{
                              padding: "0.4vw 0.6vw",
                              fontSize: "1vw",
                            }}
                          >
                            {getCurrencySymbol(selectedCurrency)}
                          </span>

                          <input
                            name="actualRoi"
                            value={formData.actualRoi}
                            onChange={handleChange}
                            type="number"
                            placeholder={hasReturnForCurrentMonth() ? "Already entered for this month" : "Enter monthly return"}
                            className="flex-1 outline-none placeholder:text-gray-400 disabled:bg-gray-50"
                            style={{
                              padding: "0.5vw 0.8vw",
                              fontSize: "0.85vw",
                            }}
                            disabled={hasReturnForCurrentMonth() || isRoiPeriodComplete()}
                          />
                        </div>
                        {hasReturnForCurrentMonth() && (
                          <span className="text-xs text-red-500 mt-1 ml-2">You entered ROI return for this month already</span>
                        )}
                      </div>
                    </>

                </div>

                <div
                  className="bg-blue-50 border border-blue-200 rounded-lg text-gray-700"
                  style={{
                    marginTop: "1.4vw",
                    padding: "0.8vw",
                    fontSize: "0.85vw",
                  }}
                >
                  <span className="font-semibold">Note:</span>
                  {" "}

                  {getNoteMessage()}
                </div>
              </div>
            ) : (
              <div>
                <h4
                  className="font-normal"
                  style={{ fontSize: "0.9vw", marginBottom: "0.6vw" }}
                >
                  Actual Returns History
                </h4>

                <div className="h-[15vw] overflow-y-auto">
                  {roiData.ReturnOfInvestment.finalized.actualRoi.map(
                    (entry, idx) => {
                      const employee = employeeDetails[entry.employeeId];
                      return (
                        <div
                          key={idx}
                          className="border border-gray-400 rounded-lg bg-white mb-[0.7vw]"
                          style={{ padding: "0.5vw 0.7vw" }}
                        >
                          <div className="flex items-start justify-between items-center w-full">
                            <div className="flex" style={{ gap: "0.8vw" }}>
                              <div className="relative w-[2.5vw] h-[2.5vw]">
                                <img
                                  src={`${import.meta.env.VITE_API_BASE_URL}${employee?.profile
                                    }`}
                                  alt={employee?.employeeName}
                                  className="w-full h-full rounded-full object-cover border-2 border-gray-200 shadow-sm"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                    e.target.nextSibling.style.display = "flex";
                                  }}
                                />

                                <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[1.2vw]">
                                  {employee?.employeeName?.[0]?.toUpperCase() ||
                                    "?"}
                                </div>
                              </div>

                              <div>
                                <div
                                  className="font-semibold text-gray-700"
                                  style={{ fontSize: "0.95vw" }}
                                >
                                  {getCurrencySymbol(roiData.costType)}
                                  {" "}

                                  {entry.amount}
                                </div>

                                <div
                                  className="text-gray-600"
                                  style={{
                                    fontSize: "0.9vw",
                                    marginTop: "0.1vw",
                                  }}
                                >
                                  {employee?.employeeName || "Unknown Employee"}
                                </div>
                              </div>
                            </div>

                            {entry.remarks && (
                              <div
                                className="flex flex-col"
                                style={{
                                  marginTop: "0.3vw",
                                  fontSize: "0.8vw",
                                }}
                                title={entry.remarks}
                              >
                                <span className="text-gray-700 font-medium">
                                  Remarks:{" "}
                                </span>

                                <span className="text-gray-700 truncate max-w-[20vw] block ml-[1vw]">
                                  {entry.remarks}
                                </span>
                              </div>
                            )}

                            <div className="flex flex-col items-end text-right">
                              <div className="flex items-center">
                                <div
                                  className="text-gray-600"
                                  style={{ fontSize: "0.75vw" }}
                                >
                                  {new Date(entry.createdAt).toLocaleDateString(
                                    "en-IN"
                                  )}
                                </div>

                                <div
                                  className="text-gray-500 ml-[0.5vw]"
                                  style={{ fontSize: "0.7vw" }}
                                >
                                  {new Date(entry.createdAt).toLocaleTimeString(
                                    "en-IN",
                                    {
                                      hour: "numeric",
                                      minute: "2-digit",
                                      hour12: true,
                                    }
                                  )}
                                </div>
                              </div>

                              <div
                                className="text-gray-500"
                                style={{
                                  fontSize: "0.75vw",
                                  marginTop: "0.3vw",
                                }}
                              >
                                Entry {idx + 1} of
                                {" "}

                                {roiData.ReturnOfInvestment.finalized.roiPeriod}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.5vw" }}
          >
            <h4 className="font-normal" style={{ fontSize: "0.9vw" }}>
              Previous ROI History
            </h4>

            <div className="h-[19vw] overflow-y-auto">
              {Object.entries(groupHistoryByDate()).map(([date, items]) => (
                <div
                  key={date}
                  className="border border-gray-500 rounded-lg overflow-hidden mb-[0.6vw]"
                >
                  <button
                    onClick={() => toggleDateExpansion(date)}
                    className="w-full bg-gray-100 hover:bg-gray-200 transition flex justify-between items-center cursor-pointer"
                    style={{ padding: "0.6vw 1vw" }}
                  >
                    <span
                      className="font-medium"
                      style={{ fontSize: "0.85vw" }}
                    >
                      {date}

                      <span className="ml-[0.7vw]">
                        {" "}

                        ({items.length}
                        {" "}

                        {items.length === 1 ? "entry" : "entries"})
                      </span>
                    </span>

                    {expandedDates[date] ? (
                      <ChevronUp style={{ width: "1.2vw", height: "1.2vw" }} />
                    ) : (
                      <ChevronDown
                        style={{ width: "1.2vw", height: "1.2vw" }}
                      />
                    )}
                  </button>

                  <div
                    className={`transition-all duration-700 ease-in-out overflow-hidden ${expandedDates[date]
                      ? "max-h-[1000px] opacity-100"
                      : "max-h-0 opacity-0"
                      }`}
                  >
                    <div className="p-[0.5vw] space-y-[0.6vw]">
                      {items.map((item, idx) => {
                        const updater = historyEmployeeDetails[item.updatedBy];
                        const creater = historyEmployeeDetails[item.createdBy];
                        const isFinalizedEntry =
                          item._id ===
                          roiData?.ReturnOfInvestment?.finalized?.historyId;

                        return (
                          <div
                            key={idx}
                            className={`rounded-lg ${isFinalizedEntry
                              ? "border-2 border-green-500 shadow-lg bg-green-50"
                              : "border border-gray-400 bg-white"
                              }`}
                            style={{ padding: "0.8vw", position: "relative" }}
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex pl-[0.3vw]" style={{ gap: "1.5vw", flexWrap: "wrap" }} >
                                <div>
                                  <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Initial Budget:</span>
                                  <div className="font-medium" style={{ fontSize: "0.85vw" }}>
                                    {getCurrencySymbol(roiData.costType)} {item.initialBudget || "0.00"}
                                  </div>
                                </div>
                                <div>
                                  <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Task & Activity:</span>
                                  <div className="font-medium" style={{ fontSize: "0.85vw" }}>
                                    {getCurrencySymbol(roiData.costType)} {item.plannedCost || "0.00"}
                                  </div>
                                </div>
                                <div>
                                  <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Report Budget:</span>
                                  <div className="font-medium" style={{ fontSize: "0.85vw" }}>
                                    {getCurrencySymbol(roiData.costType)} {item.actualCost || "0.00"}
                                  </div>
                                </div>
                                <div>
                                  <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Total Budget:</span>
                                  <div className="font-medium" style={{ fontSize: "0.85vw" }}>
                                    {getCurrencySymbol(roiData.costType)} {item.totalBudget || "0.00"}
                                  </div>
                                </div>
                                <div>
                                  <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Period:</span>
                                  <div className="font-medium" style={{ fontSize: "0.85vw" }}>{item.roiPeriod} months</div>
                                </div>
                                <div>
                                  <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Monthly ROI:</span>
                                  <div className="font-medium" style={{ fontSize: "0.85vw" }}>
                                    {item.totalBudget ? `${getCurrencySymbol(roiData.costType)} ${(item.totalBudget / item.roiPeriod).toFixed(2)}` : "N/A"}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-[2vw]">
                                {item.updatedBy && updater && (
                                  <div className="flex items-center justify-between pt-[0.5vw]">
                                    <div className="flex items-center" style={{ gap: "0.6vw" }}>
                                      <div className="relative" style={{ width: "2vw", height: "2vw" }}>
                                        <img
                                          src={`${import.meta.env.VITE_API_BASE_URL}${updater.profile}`}
                                          alt={updater.employeeName}
                                          className="w-full h-full rounded-full object-cover border-2 border-gray-200 shadow-sm"
                                          onError={(e) => {
                                            e.target.style.display = "none";
                                            e.target.nextSibling.style.display = "flex";
                                          }}
                                        />
                                        <div
                                          className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium"
                                          style={{ fontSize: "0.9vw" }}
                                        >
                                          {updater.employeeName?.[0]?.toUpperCase() || "?"}
                                        </div>
                                      </div>
                                      <div className="flex flex-col">
                                        <div className="font-medium text-gray-700" style={{ fontSize: "0.8vw" }}>
                                          {updater.employeeName || "Unknown"}
                                        </div>
                                        <div className="text-right">
                                          <div className="flex items-center" style={{ gap: "0.5vw" }}>
                                            <div className="text-gray-600" style={{ fontSize: "0.75vw" }}>
                                              {new Date(item.updatedAt).toLocaleDateString("en-IN")}
                                            </div>
                                            <div className="text-gray-500" style={{ fontSize: "0.7vw" }}>
                                              {new Date(item.updatedAt).toLocaleTimeString("en-IN", {
                                                hour: "numeric",
                                                minute: "2-digit",
                                                hour12: true,
                                              })}
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                <div className="flex items-center gap-[0.5vw]">
                                  <span
                                    className={`rounded-full font-medium min-w-[6vw] flex justify-center ${item.status === "accepted"
                                      ? isFinalizedEntry
                                        ? "bg-green-500 text-white"
                                        : "bg-green-100 text-green-700"
                                      : item.status === "denied"
                                        ? "bg-red-100 text-red-700"
                                        : "bg-yellow-100 text-yellow-700"
                                      }`}
                                    style={{ padding: "0.3vw 0.6vw", fontSize: "0.75vw" }}
                                  >
                                    {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                                  </span>
                                  {item.status === "requested" && (
                                    <button
                                      onClick={() => handleDeleteHistory(item._id)}
                                      className="text-red-600 hover:bg-red-50 rounded-full p-[0.4vw] transition cursor-pointer"
                                      title="Delete Request"
                                    >
                                      <Trash2 className="w-[1vw] h-[1vw] cursor-pointer text-red-700" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center pl-[0.3vw] mt-[0.3vw] text-[0.75vw]" style={{ gap: "0.5vw" }}>
                              {creater && (
                                <div className="relative my-[0.3vw]" style={{ width: "2vw", height: "2vw" }} title={creater.employeeName}>
                                  <img
                                    src={`${import.meta.env.VITE_API_BASE_URL}${creater.profile}`}
                                    alt={creater.employeeName}
                                    className="w-full h-full rounded-full object-cover border-2 border-gray-200 shadow-sm"
                                    onError={(e) => {
                                      e.target.style.display = "none";
                                      e.target.nextSibling.style.display = "flex";
                                    }}
                                  />
                                  <div
                                    className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium"
                                    style={{ fontSize: "0.9vw" }}
                                  >
                                    {creater.employeeName?.[0]?.toUpperCase() || "?"}
                                  </div>
                                </div>
                              )}
                              Submitted At :
                              <div className="text-gray-600" style={{ fontSize: "0.75vw" }}>
                                {new Date(item.createdAt).toLocaleDateString("en-IN")}
                              </div>
                              <div className="text-gray-500" style={{ fontSize: "0.7vw" }}>
                                {new Date(item.createdAt).toLocaleTimeString("en-IN", {
                                  hour: "numeric",
                                  minute: "2-digit",
                                  hour12: true,
                                })}
                              </div>
                            </div>

                            {item.remarks && (
                              <div
                                className={`rounded-lg ${isFinalizedEntry ? "bg-green-50" : "bg-gray-100"}`}
                                style={{ padding: "0.5vw", marginTop: "0.4vw" }}
                              >
                                <span className="text-gray-700" style={{ fontSize: "0.75vw" }}>Remarks:</span>
                                <div className="text-gray-500" style={{ fontSize: "0.8vw", marginTop: "0.1vw" }}>
                                  {item.remarks}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-between items-center sticky bottom-0 bg-white border-t border-gray-200 pt-[0.5vw]">
          {hasHistory && (
            <button
              className="flex items-center text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
              style={{ gap: "0.4vw", padding: "0.5vw 1vw", fontSize: "0.9vw" }}
              onClick={() => setShowPrevious(!showPrevious)}
            >
              {showPrevious ? (
                <>
                  <svg
                    style={{ width: "1.3vw", height: "1.3vw" }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 19l-7-7m0 0l7-7m-7 7h18"
                    />
                  </svg>
                  Back to Form
                </>
              ) : (
                <>
                  <svg
                    style={{ width: "1.3vw", height: "1.3vw" }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  View Previous
                </>
              )}
            </button>
          )}

          <div className="flex items-center ml-auto" style={{ gap: "0.8vw" }}>
            <button
              onClick={onClose}
              className="rounded-full border border-gray-400 text-gray-600 hover:bg-gray-100 transition cursor-pointer"
              style={{ padding: "0.4vw 1.2vw", fontSize: "0.85vw" }}
            >
              Close
            </button>

            {!showPrevious && (
              <>
                {isEditing && activeTab === "form" && (
                  <button
                    onClick={() => {
                      setIsEditing(false);
                      fetchRoiData();
                    }}
                    className="rounded-full border border-gray-400 text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                    style={{ padding: "0.4vw 1.2vw", fontSize: "0.85vw" }}
                  >
                    Cancel Edit
                  </button>
                )}

                {activeTab === "form" && (

                  <button
                    onClick={handleSubmit}
                    disabled={
                      loading ||
                      (isDisabled && !isEditing && hasReturnForCurrentMonth())
                    }
                    className={`rounded-full text-white transition cursor-pointer ${loading ||
                      (isDisabled && !isEditing && hasReturnForCurrentMonth())
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700"
                      }`}
                    style={{ padding: "0.4vw 1.2vw", fontSize: "0.85vw" }}
                  >
                    {loading
                      ? "Submitting..."
                      : isEditing
                        ? "Submit Edit"
                        : "Submit"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
