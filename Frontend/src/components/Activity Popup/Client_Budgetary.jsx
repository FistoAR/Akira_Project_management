import { useState, useEffect, useRef } from "react";
import UploadBox from "../UploadDialogBox";
import { useNotification } from "../NotificationContext";
import PreviewModal from "../Project/PreviewModal";
import { useConfirm } from "../ConfirmContext";
import { Trash2 } from "lucide-react";

export default function FinancialDetails({
  onCancel,
  OpenId,
  currentStage,
  uptoStage,
  MasterEdit,
}) {
  const { notify } = useNotification();
  const confirm = useConfirm();
  const [employeeID, setEmployeeID] = useState(null);
  const [accessIDs, setAccessIDs] = useState([]);
  const [viewMode, setViewMode] = useState(false);
  const [visible, setvisible] = useState(false);
  const [EditNextFollowupDate, setEditNextFollowupDate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addContacts, setaddContacts] = useState(false);
  const [previouslySelectedContact, setPreviouslySelectedContact] =
    useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [activeHistoryTab, setActiveHistoryTab] = useState("po");
  const [previewFile, setPreviewFile] = useState(null);

  const [costEntry, setCostEntry] = useState([
    { category: "", item: "", amount: "" },
  ]);

  const [contactPersons, setContactPersons] = useState([]);

  const [documentHistory, setDocumentHistory] = useState({
    po: { finalized: {}, history: [] },
    invoice: { finalized: {}, history: [] },
    quotation: { finalized: {}, history: [] },
  });

  const [costEntryHistory, setCostEntryHistory] = useState({
    finalized: { items: [] },
    history: [],
  });

  const [ProjectDetails, setProjectDetails] = useState({
    companyName: "",
    projectName: "",
  });

  const [formData, setFormData] = useState({
    clientId: OpenId || "",
    employeeId: employeeID,
    accountNumber: "",
    ifscCode: "",
    bankName: "",
    accountHolderName: "",
    clientGstNo: "",
    contactPersonID: "",
    nextFollowupDate: "",
  });

  const [newDocuments, setNewDocuments] = useState({
    po: null,
    invoice: null,
    quotation: null,
  });

  const [billingInput, setBillingInput] = useState({
    costCurrencyType: "INR",
  });

  const [ContactPersonDetails, setContactDetails] = useState({
    contactPerson: "",
    contactNumber: "",
    emailId: "",
    designation: "",
  });

  const subcosts = {
    "Direct Cost": [
      "Material cost",
      "Manpower cost",
      "Equipment & Tools",
      "Subcontracting",
    ],
    "Indirect Cost": [
      "Utilities",
      "Testing",
      "Handling & Storage",
      "Cunsultaion",
    ],
    Overheads: [
      "Administrative Overhead",
      "Factory Overhead",
      "Finance & IT Overhead",
    ],
    "Transportation & Logistics": [
      "Inward Freight",
      "Outward Freight",
      "Customs / Duties",
    ],
    "Miscellaneous cost": [
      "Documentation & Training",
      "Certifications & Audits",
      "Travel / Lodging",
    ],
  };

  const currencyOptions = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£",
    JPY: "¥",
  };

  const handleCostCurrencyChange = (e) => {
    const selected = e.target.value;
    setBillingInput((prev) => ({
      ...prev,
      costCurrencyType: selected,
    }));
  };

  const addContact = () => {
    if (!addContacts) {
      setPreviouslySelectedContact({
        contactPerson: ContactPersonDetails.contactPerson,
        contactNumber: ContactPersonDetails.contactNumber,
        emailId: ContactPersonDetails.emailId,
        designation: ContactPersonDetails.designation,
        contactPersonId: formData.contactPersonID,
      });

      setContactDetails({
        contactPerson: "",
        contactNumber: "",
        emailId: "",
        designation: "",
      });
    } else {
      if (previouslySelectedContact) {
        setContactDetails({
          contactPerson: previouslySelectedContact.contactPerson,
          contactNumber: previouslySelectedContact.contactNumber,
          emailId: previouslySelectedContact.emailId,
          designation: previouslySelectedContact.designation,
        });

        setFormData((prev) => ({
          ...prev,
          contactPersonID: previouslySelectedContact.contactPersonId,
        }));
      } else {
        setContactDetails({
          contactPerson: "",
          contactNumber: "",
          emailId: "",
          designation: "",
        });

        setFormData((prev) => ({
          ...prev,
          contactPersonID: "",
        }));
      }
    }

    setaddContacts(!addContacts);
  };

  const formatToIndianDateTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  };

  const addCostEntry = () => {
    setCostEntry([...costEntry, { category: "", item: "", amount: "" }]);
  };

  const removeCostEntry = (index) => {
    setCostEntry(costEntry.filter((_, i) => i !== index));
  };

  const handleCostChange = (index, field, value) => {
    const updated = [...costEntry];

    if (field === "category") {
      updated[index]["item"] = "";
    }

    updated[index][field] = value;
    setCostEntry(updated);
  };

  const getSubcostsForEntry = (entryIndex) => {
    const category = costEntry[entryIndex]?.category;
    return category ? subcosts[category] || [] : [];
  };

  const handleDocumentUpload = (docType, file) => {
    setNewDocuments((prev) => ({
      ...prev,
      [docType]: file,
    }));
  };

  const removeNewDocument = (docType) => {
    setNewDocuments((prev) => ({
      ...prev,
      [docType]: null,
    }));
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleContactChange = (field, value) => {
    setContactDetails((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleBillingChange = (field, value) => {
    setBillingInput((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  useEffect(() => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (storedUser) {
      const user = JSON.parse(storedUser);
      setEmployeeID(user.id);
      setFormData((prev) => ({
        ...prev,
        employeeId: user.id,
      }));
    }

    if (currentStage < uptoStage) {
      setViewMode(true);
    }

    if (currentStage === uptoStage) {
      setEditNextFollowupDate(true);
    }

    if (OpenId) {
      const loadProgressData = async () => {
        try {
          setLoading(true);

          const ProjectDetails = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/InitiateInsert?clientId=${OpenId}`
          );
          const ProjectData = await ProjectDetails.json();
          setProjectDetails({
            companyName: ProjectData.companyName || "",
            projectName: ProjectData.projectName || "",
          });

          if (
            ProjectData.accessGrantedTo &&
            ProjectData.accessGrantedTo.length > 0
          ) {
            setAccessIDs(
              ProjectData.accessGrantedTo.map((item) => item.employeeId)
            );
          }

          const res = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_on_track?clientId=${OpenId}`
          );
          const data = await res.json();

          const contactPersons = (data.ContactPersons || []).map((item) => ({
            contactPerson: item.contactPerson,
            emailId: item.emailId,
            designation: item.designation,
            contactNumber: item.contactNumber,
            id: item._id,
          }));
          setContactPersons(contactPersons);

          const fetchBudgetary = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_Budgetary?clientId=${OpenId}`
          );
          const budgetaryData = await fetchBudgetary.json();

          if (budgetaryData.status !== "Client not found") {
            setFormData((prev) => ({
              ...prev,
              accountNumber: budgetaryData.FinancialData.accountNumber || "",
              ifscCode: budgetaryData.FinancialData.ifscCode || "",
              bankName: budgetaryData.FinancialData.bankName || "",
              accountHolderName:
                budgetaryData.FinancialData.accountHolderName || "",
              clientGstNo: budgetaryData.FinancialData.clientGstNo || "",
              contactPersonID: budgetaryData.contactPersonID || "",
              nextFollowupDate: budgetaryData.nextFollowupDate || "",
            }));

            if (budgetaryData.Contacts && budgetaryData.Contacts.length > 0) {
              const contact = budgetaryData.Contacts?.find(
                (c) => c._id === budgetaryData.contactPersonID
              );

              if (contact) {
                setContactDetails({
                  contactPerson: contact.contactPerson || "",
                  contactNumber: contact.contactNumber || "",
                  emailId: contact.emailId || "",
                  designation: contact.designation || "",
                });
              } else {
                setContactDetails({
                  contactPerson: "",
                  contactNumber: "",
                  emailId: "",
                  designation: "",
                });
              }
            }

            if (budgetaryData.Documents) {
              setDocumentHistory(budgetaryData.Documents);
            }

            if (budgetaryData.CostEntries) {
              setCostEntryHistory(budgetaryData.CostEntries);

              if (
                budgetaryData.CostEntries.finalized &&
                budgetaryData.CostEntries.finalized.items.length > 0
              ) {
                setCostEntry(budgetaryData.CostEntries.finalized.items);
                setBillingInput((prev) => ({
                  ...prev,
                  costCurrencyType:
                    budgetaryData.CostEntries.finalized.costType || "INR",
                }));
              }
            }

            setvisible(true);
          }
        } catch (error) {
          notify({
            title: "Error",
            message: `Something Wrong : ${error}`,
          });
        } finally {
          setLoading(false);
        }
      };

      loadProgressData();
    }
  }, [OpenId]);

  const showError = (message) => {
    notify({
      title: "Warning",
      message: message,
    });
    return false;
  };

  const validateRequired = (value, fieldName) => {
    if (!value || value.toString().trim() === "") {
      return showError(`Please enter ${fieldName}`);
    }
    return true;
  };

  const validateForm = (type = false) => {
    if (!formData.contactPersonID) {
      return showError("Please select a contact person from the dropdown");
    }

    if (addContacts) {
      if (
        !validateRequired(
          ContactPersonDetails.contactPerson,
          "contact person name"
        )
      )
        return false;
      if (
        !validateRequired(
          ContactPersonDetails.contactNumber,
          "contact person phone number"
        )
      )
        return false;

      const phoneRegex = /^[0-9\s\-\+\(\)]+$/;
      if (!phoneRegex.test(ContactPersonDetails.contactNumber.trim())) {
        return showError("Please enter a valid phone number for contact");
      }

      if (
        ContactPersonDetails.emailId &&
        ContactPersonDetails.emailId.trim() !== ""
      ) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(ContactPersonDetails.emailId.trim())) {
          return showError("Please enter a valid email address for contact");
        }
      }
    }

    for (let i = 0; i < costEntry.length; i++) {
      if (!type && costEntry.length < 2) continue;
      const entry = costEntry[i];
      if (!entry.category?.trim())
        return showError(`Please select category for cost entry ${i + 1}`);
      if (!entry.item?.trim())
        return showError(`Please select item for cost entry ${i + 1}`);
      if (!entry.amount?.toString().trim())
        return showError(`Please enter amount for cost entry ${i + 1}`);
      if (isNaN(entry.amount) || parseFloat(entry.amount) <= 0) {
        return showError(
          `Please enter a valid positive amount for cost entry ${i + 1}`
        );
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const hasNewPO = newDocuments.po instanceof File;
      const hasNewInvoice = newDocuments.invoice instanceof File;
      const hasNewQuotation = newDocuments.quotation instanceof File;
      const hasFiles = hasNewPO || hasNewInvoice || hasNewQuotation;

      if (hasFiles) {
        const formDataToSend = new FormData();

        const submitData = { ...formData };
        delete submitData.po;
        formDataToSend.append("SubmitData", JSON.stringify(submitData));
        formDataToSend.append("visible", !visible);

        if (addContacts && ContactPersonDetails.contactPerson) {
          formDataToSend.append(
            "ContactPersons",
            JSON.stringify([ContactPersonDetails])
          );
        } else {
          formDataToSend.append("ContactPersons", JSON.stringify(null));
        }
        const costEntries = {
          ...billingInput,
          items: costEntry,
        };

        const hasValidItems =
          Array.isArray(costEntry) &&
          costEntry.length > 0 &&
          costEntry.some(
            (item) =>
              item.category?.trim() !== "" ||
              item.item?.trim() !== "" ||
              item.amount?.toString().trim() !== ""
          );

        if (hasValidItems) {
          formDataToSend.append("costEntries", JSON.stringify([costEntries]));
        }

        if (hasNewPO) formDataToSend.append("po", newDocuments.po);
        if (hasNewInvoice)
          formDataToSend.append("invoice", newDocuments.invoice);
        if (hasNewQuotation)
          formDataToSend.append("quotation", newDocuments.quotation);

        const headers = {};
        if (hasNewPO) headers["x-upload-po"] = "true";
        if (hasNewInvoice) headers["x-upload-invoice"] = "true";
        if (hasNewQuotation) headers["x-upload-quotation"] = "true";

        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Budgetary`,
          {
            method: "POST",
            headers: headers,
            body: formDataToSend,
          }
        );

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        notify({
          title: "Success",
          message: data.message,
        });
      } else {
        const requestBody = {
          SubmitData: formData,
          ContactPersons:
            addContacts && ContactPersonDetails.contactPerson
              ? [ContactPersonDetails]
              : null,
          visible: !visible,
        };

        const costEntries = {
          ...billingInput,
          items: costEntry,
        };

        const hasValidItems =
          Array.isArray(costEntry) &&
          costEntry.length > 0 &&
          costEntry.some(
            (item) =>
              item.category?.trim() !== "" ||
              item.item?.trim() !== "" ||
              item.amount?.toString().trim() !== ""
          );

        if (hasValidItems) {
          requestBody.costEntries = [costEntries];
        }

        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Budgetary`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestBody),
          }
        );

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        notify({
          title: "Success",
          message: data.message,
        });
      }

      onCancel();
    } catch (error) {
      notify({
        title: "Error",
        message: "Failed to save data",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!validateForm(true)) {
      return;
    }

    try {
      setLoading(true);

      const updateData = {
        clientId: OpenId,
        employeeId: employeeID,
        FinancialData: {
          accountNumber: formData.accountNumber,
          ifscCode: formData.ifscCode,
          bankName: formData.bankName,
          accountHolderName: formData.accountHolderName,
          clientGstNo: formData.clientGstNo,
        },
        nextFollowupDate: formData.nextFollowupDate,
        CostEntries: [
          {
            costCurrencyType: billingInput.costCurrencyType,
            items: costEntry,
          },
        ],
      };

      const hasNewPO = newDocuments.po instanceof File;
      const hasNewInvoice = newDocuments.invoice instanceof File;
      const hasNewQuotation = newDocuments.quotation instanceof File;
      const hasNewFiles = hasNewPO || hasNewInvoice || hasNewQuotation;

      let response;

      if (hasNewFiles) {
        const formDataToSend = new FormData();
        formDataToSend.append("updateData", JSON.stringify(updateData));

        if (hasNewPO) formDataToSend.append("po", newDocuments.po);
        if (hasNewInvoice)
          formDataToSend.append("invoice", newDocuments.invoice);
        if (hasNewQuotation)
          formDataToSend.append("quotation", newDocuments.quotation);

        const headers = {};
        if (hasNewPO) headers["x-upload-po"] = "true";
        if (hasNewInvoice) headers["x-upload-invoice"] = "true";
        if (hasNewQuotation) headers["x-upload-quotation"] = "true";

        response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Budgetary`,
          {
            method: "PUT",
            headers: headers,
            body: formDataToSend,
          }
        );
      } else {
        response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Budgetary`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updateData),
          }
        );
      }

      const result = await response.json();

      if (result.status === "Success") {
        notify({
          title: "Success",
          message: result.message || "Data updated successfully",
        });
      } else {
        notify({
          title: "Error",
          message: result.message || "Something Wrong",
        });
      }

      onCancel();
    } catch (error) {
      notify({
        title: "Error",
        message: "Failed to update data. Please try again",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteHistory = async (type, historyIndex) => {
    const ok = await confirm({
      type: "error",
      title: `Are you sure want to delete this request?`,
      message: "This action cannot be undone.\nAre you sure?",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
    });

    if (ok) {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Budgetary/history`,
          {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              clientId: OpenId,
              type: type,
              historyIndex: historyIndex,
              employeeId: employeeID,
            }),
          }
        );

        const result = await response.json();

        if (response.ok) {
          notify({
            title: "Success",
            message: "Requested one deleted successfully",
          });

          const fetchBudgetary = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_Budgetary?clientId=${OpenId}`
          );
          const budgetaryData = await fetchBudgetary.json();

          if (budgetaryData.status !== "Client not found") {
            if (budgetaryData.Documents) {
              setDocumentHistory(budgetaryData.Documents);
            }

            if (budgetaryData.CostEntries) {
              setCostEntryHistory(budgetaryData.CostEntries);
            }
          }
        } else {
          notify({
            title: "Error",
            message: result.message || "Failed to delete requested one",
          });
        }
      } catch (error) {
        notify({
          title: "Error",
          message: "Failed to delete requested one",
        });
      }
    }
  };

  const handledownload = async (filePath, fileType) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}${filePath}`
      );
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      const fileName = fileType || "downloaded-file";
      a.download = fileName;

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.URL.revokeObjectURL(url);
    } catch (err) {
      notify({
        title: "Error",
        message: `Download failed: ${err}`,
      });
    }
  };

  const renderDocumentSection = (docType, label) => {
    const doc = documentHistory[docType];
    const newDoc = newDocuments[docType];
    const hasFinalizedDoc = doc?.finalized?.path;

    return (
      <div className="flex flex-col">
        <label className="text-[0.85vw] text-black-900 mb-[0.3vw]">
          {label}
        </label>
        <div className="flex w-[100%] gap-4 flex-col">
          <label
            className={`border border-gray-700 rounded-full text-gray-400 flex justify-between items-center ${
              visible && !MasterEdit
                ? "pointer-events-none opacity-90"
                : "cursor-pointer"
            }`}
          >
            <UploadBox
              allowedTypes={[".doc", ".docx", ".webp", ".jpg", ".jpeg", ".pdf"]}
              maxSizeMB={10}
              placeholder={`Upload ${label}`}
              onFileSelect={(file) => handleDocumentUpload(docType, file)}
              FormType="1"
            />
          </label>

          {newDoc && (
            <DocumentPreview
              file={newDoc}
              onRemove={() => removeNewDocument(docType)}
              isNew={true}
              visible={visible}
              MasterEdit={MasterEdit}
              onDownload={null}
            />
          )}

          {hasFinalizedDoc && !newDoc && (
            <DocumentPreview
              file={{ path: doc.finalized.path, name: doc.finalized.filename }}
              onRemove={null}
              isNew={false}
              visible={visible}
              MasterEdit={MasterEdit}
              onDownload={() => handledownload(doc.finalized.path, label)}
            />
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="bg-white w-full max-w-9xl shadow-xl p-4 sm:p-6 md:p-8 flex items-center justify-center h-[84%] max-h-[84%]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white w-full max-w-9xl shadow-xl flex flex-col h-[84%] max-h-[84%] min-h-[84%] text-black">
        {!showHistory ? (
          <div className="flex-1 p-[1.2vw] h-[90%] max-h-[90%] overflow-auto">
            <div>
              <h3 className="text-[1vw] font-semibold text-black inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/ProgressMonitoring.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Project Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <Field
                  label="Company Name"
                  placeholder=""
                  value={ProjectDetails.companyName}
                  readOnly={true}
                  multiline={true}
                />
                <Field
                  label="Project Name"
                  placeholder=""
                  value={ProjectDetails.projectName}
                  readOnly={true}
                  multiline={true}
                />
              </div>
            </div>

            {!MasterEdit && (
              <div className="mt-[1.2vw]">
                <h3 className="text-[1vw] font-semibold text-black mb-2 inline-flex items-center gap-1">
                  <img
                    src="/ActivityPopupLogos/Report.svg"
                    alt="icon"
                    className="w-[1.2vw] h-[1.2vw]"
                  />
                  Contact Person Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {addContacts ? (
                    <Field
                      label="Contact Person Name *"
                      placeholder="Enter Contact Person Name"
                      value={ContactPersonDetails.contactPerson}
                      onChange={(value) =>
                        handleContactChange("contactPerson", value)
                      }
                    />
                  ) : (
                    <SelectField1
                      label="Contact Person Name *"
                      options={[...contactPersons.map((c) => c.contactPerson)]}
                      ids={[...contactPersons.map((c) => c.id)]}
                      value={
                        contactPersons.find(
                          (c) =>
                            c.contactPerson ===
                            ContactPersonDetails.contactPerson
                        )?.id || ""
                      }
                      onChange={(value) => {
                        const selected = contactPersons.find(
                          (c) => c.id === value
                        );
                        if (selected) {
                          setContactDetails((prev) => ({
                            ...prev,
                            contactPerson: selected.contactPerson,
                            contactNumber: selected.contactNumber,
                            emailId: selected.emailId,
                            designation: selected.designation,
                          }));
                          setFormData((prev) => ({
                            ...prev,
                            contactPersonID: selected.id,
                          }));
                        } else {
                          setContactDetails((prev) => ({
                            ...prev,
                            contactPerson: "",
                            contactNumber: "",
                            emailId: "",
                            designation: "",
                          }));
                        }
                      }}
                    />
                  )}

                  <Field
                    label="Phone Number"
                    placeholder={
                      addContacts
                        ? "Enter Phone Number"
                        : "Select Contact Person First"
                    }
                    value={ContactPersonDetails.contactNumber}
                    onChange={(value) =>
                      handleContactChange("contactNumber", value)
                    }
                    readOnly={addContacts ? false : true}
                  />

                  <Field
                    label="Email ID"
                    placeholder={
                      addContacts
                        ? "Enter Email ID"
                        : "Select Contact Person First"
                    }
                    value={ContactPersonDetails.emailId}
                    onChange={(value) => handleContactChange("emailId", value)}
                    readOnly={addContacts ? false : true}
                  />

                  <Field
                    label="Designation"
                    placeholder={
                      addContacts
                        ? "Enter Designation"
                        : "Select Contact Person First"
                    }
                    value={ContactPersonDetails.designation}
                    onChange={(value) =>
                      handleContactChange("designation", value)
                    }
                    readOnly={addContacts ? false : true}
                  />
                </div>

                {!viewMode && !MasterEdit && (
                  <button
                    type="button"
                    onClick={addContact}
                    className={`flex items-center mt-4 px-[0.6vw] py-[0.3vw] rounded-full border text-[0.7vw] text-white ${
                      !addContacts
                        ? "bg-gray-700 border-gray-700 hover:bg-gray-900"
                        : "bg-red-500 border-white hover:bg-red"
                    }`}
                  >
                    <span className="text-[0.76vw] mr-[0.3vw] cursor-pointer">
                      {!addContacts ? (
                        <>
                          <span className="text-[0.76vw] mr-[0.3vw]">+</span>{" "}
                          Add Contact
                        </>
                      ) : (
                        "Cancel"
                      )}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="mt-[1.2vw]">
              <h3 className="text-[1vw] font-semibold text-black inline-flex items-center gap-1 mb-2">
                <img
                  src="/ActivityPopupLogos/Financial Details.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Financial Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                <Field
                  label="Bank Name"
                  placeholder="Bank Name"
                  value={formData.bankName}
                  onChange={(value) => handleInputChange("bankName", value)}
                  readOnly={visible && !MasterEdit ? true : false}
                />
                <Field
                  label="Account Holder name"
                  placeholder="Enter Holder name"
                  value={formData.accountHolderName}
                  onChange={(value) =>
                    handleInputChange("accountHolderName", value)
                  }
                  readOnly={visible && !MasterEdit ? true : false}
                />
                <Field
                  label="Bank Account number"
                  placeholder="Enter Account number"
                  value={formData.accountNumber}
                  onChange={(value) =>
                    handleInputChange("accountNumber", value)
                  }
                  readOnly={visible && !MasterEdit ? true : false}
                />
                <Field
                  label="IFSC Code"
                  placeholder="Enter IFSC Code"
                  value={formData.ifscCode}
                  onChange={(value) => handleInputChange("ifscCode", value)}
                  readOnly={visible && !MasterEdit ? true : false}
                />
                <Field
                  label="Client GST No"
                  placeholder="Enter GST No"
                  value={formData.clientGstNo}
                  onChange={(value) => handleInputChange("clientGstNo", value)}
                  readOnly={visible && !MasterEdit ? true : false}
                />
              </div>
            </div>

            <div className="mt-[1.2vw]">
              <h3 className="text-[1vw] font-semibold text-black mb-2 inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/PO.webp"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Upload Project Documents
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {renderDocumentSection("po", "Purchase Order")}
                {renderDocumentSection("invoice", "Invoice")}
                {renderDocumentSection("quotation", "Quotation")}
                {!viewMode && (
                  <div className="">
                    <h3 className="text-[0.85vw] text-black-900 mb-[0.3vw]">
                      Next Followup date
                    </h3>
                    <div className="flex flex-col ">
                      <div className="relative flex items-center border rounded-full border-gray-700 overflow-hidden">
                        <input
                          type="date"
                          className="flex-1 px-[0.8vw] py-[0.4vw] outline-none placeholder:text-[0.75vw] text-[0.75vw] placeholder:text-gray-400"
                          min={new Date().toISOString().split("T")[0]}
                          onChange={(e) =>
                            handleInputChange(
                              "nextFollowupDate",
                              e.target.value
                            )
                          }
                          value={formData.nextFollowupDate}
                          disabled={
                            visible && !MasterEdit
                              ? true
                              : EditNextFollowupDate
                              ? false
                              : true
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-[1.2vw]">
              <h3 className="text-[1vw] font-semibold text-black inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/CostsEntry.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Costs Entry{" "}
              </h3>

              <div className="overflow-x-auto mt-[1vw]">
                <table className="w-full border border-gray-300 text-[0.85vw]">
                  <thead>
                    <tr className="bg-blue-100">
                      <th className="border border-gray-300 px-[0.5vw] py-[0.4vw] rounded-tl-lg text-left text-black-900">
                        No
                      </th>
                      <th className="border border-gray-300 px-[0.5vw] py-[0.4vw] text-left text-black-900">
                        Cost Category
                      </th>
                      <th className="border border-gray-300 px-[0.5vw] py-[0.4vw] text-left text-black-900">
                        Cost Item
                      </th>
                      <th className="border border-gray-300 px-[0.5vw] py-[0.4vw] rounded-tr-lg text-left text-black-900">
                        Amount
                        <select
                          className="ml-[0.5vw] bg-white rounded-full px-[0.3vw] py-[0.1vw] text-[0.8vw] border-0"
                          onChange={handleCostCurrencyChange}
                          value={billingInput.costCurrencyType}
                          disabled={visible && !MasterEdit ? true : false}
                        >
                          <option value="INR">₹</option>
                          <option value="USD">$</option>
                          <option value="EUR">€</option>
                          <option value="GBP">£</option>
                          <option value="JPY">¥</option>
                        </select>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {costEntry.map((entry, index) => (
                      <tr key={index}>
                        <td className="border border-gray-300 px-[0.7vw] py-[0.3vw] text-black-700">
                          {String(index + 1).padStart(2, "0")}
                        </td>

                        <td className="border border-gray-300 px-[0.7vw] py-[0.3vw] text-black-700">
                          <select
                            className="w-full rounded px-[0.7vw] py-[0.3vw]"
                            value={entry.category}
                            onChange={(e) =>
                              handleCostChange(
                                index,
                                "category",
                                e.target.value
                              )
                            }
                            disabled={visible && !MasterEdit ? true : false}
                          >
                            <option value="">Select Category</option>
                            <option value="Direct Cost">Direct Cost</option>
                            <option value="Indirect Cost">Indirect Cost</option>
                            <option value="Overheads">Overheads</option>
                            <option value="Transportation & Logistics">
                              Transportation & Logistics
                            </option>
                            <option value="Miscellaneous cost">
                              Miscellaneous cost
                            </option>
                          </select>
                        </td>

                        <td className="border border-gray-300 px-[0.7vw] py-[0.3vw] text-black-700">
                          <select
                            className="w-full rounded px-[0.7vw] py-[0.3vw]"
                            value={entry.item}
                            onChange={(e) =>
                              handleCostChange(index, "item", e.target.value)
                            }
                            disabled={
                              !entry.category || (visible && !MasterEdit)
                                ? true
                                : false
                            }
                          >
                            <option value="">
                              {entry.category
                                ? "Select Item"
                                : "Select Category First"}
                            </option>
                            {getSubcostsForEntry(index).map((sc, i) => (
                              <option key={i} value={sc}>
                                {sc}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="flex items-center border border-gray-300 px-[0.7vw] py-[0.3vw]">
                          <input
                            type="number"
                            value={entry.amount}
                            onChange={(e) =>
                              handleCostChange(index, "amount", e.target.value)
                            }
                            className="w-full rounded px-[0.7vw] py-[0.3vw]"
                            disabled={visible && !MasterEdit ? true : false}
                          />
                          {costEntry.length > 1 && (!visible || MasterEdit) && (
                            <div
                              className={`cursor-pointer text-gray-500 hover:text-red-600 hover:bg-red-100 ml-[0.5vw] rounded-full p-1 transition-colors`}
                              onClick={() => removeCostEntry(index)}
                            >
                              ❌
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-blue-50 font-semibold">
                      <td
                        colSpan="3"
                        className="border border-gray-300 px-[0.7vw] py-[0.4vw] text-right text-black-900"
                      >
                        Total:
                      </td>
                      <td className="border border-gray-300 px-[0.7vw] py-[0.4vw] text-black-900">
                        {currencyOptions[billingInput.costCurrencyType]}{" "}
                        {costEntry
                          .reduce(
                            (sum, entry) =>
                              sum + (parseFloat(entry.amount) || 0),
                            0
                          )
                          .toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {(!visible || MasterEdit) && (
                <button
                  className={`flex items-center mt-[0.6vw] px-[0.8vw] rounded-full text-[0.75vw] text-gray-800 bg-gray-200 ${
                    visible && !MasterEdit
                      ? "pointer-events-none opacity-90"
                      : "hover:bg-gray-900 hover:text-white cursor-pointer"
                  }`}
                  onClick={addCostEntry}
                >
                  <span className="text-[1vw] mr-[0.3vw]">+</span>Add
                </button>
              )}
            </div>
          </div>
        ) : (
          <HistoryView
            documentHistory={documentHistory}
            costEntryHistory={costEntryHistory}
            activeTab={activeHistoryTab}
            setActiveTab={setActiveHistoryTab}
            onClose={() => setShowHistory(false)}
            formatToIndianDateTime={formatToIndianDateTime}
            currencyOptions={currencyOptions}
            handledownload={handledownload}
            setPreviewFile={setPreviewFile}
            MasterEdit={MasterEdit}
            handleDeleteHistory={handleDeleteHistory}
          />
        )}

        <div className="h-[10%] flex items-center relative border-t border-gray-300">
          {!showHistory ? (
            <div
              className="flex items-center gap-[0.5vw] w-[20%] pl-[1vw] cursor-pointer hover:text-blue-500"
              onClick={() => setShowHistory(true)}
            >
              <img
                src="/ProjectPages/overview/history.webp"
                className="w-[1.2vw] h-[1.2vw]"
              />
              <span className="text-[0.85vw]">View Previous</span>
            </div>
          ) : (
            <div
              className="flex items-center gap-[0.5vw] w-[20%] pl-[1vw] cursor-pointer hover:text-blue-500"
              onClick={() => setShowHistory(false)}
            >
              <img
                src="/ProjectPages/overview/back.webp "
                className="w-[1.2vw] h-[1.2vw]"
              />
              <span className="text-[0.85vw]">Back to Form</span>
            </div>
          )}

          <div
            className={`flex flex-wrap justify-end w-[80%] items-center gap-3 p-[1.2vw]`}
          >
            <button
              className="px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw] min-w-[5vw] text-gray-600 bg-gray-200 hover:bg-gray-300 cursor-pointer transition-colors"
              onClick={onCancel}
            >
              Cancel
            </button>

            {!showHistory && (
              <>
                {!visible &&
                  !MasterEdit &&
                  (accessIDs.includes(employeeID) ||
                    formData.employeeId === employeeID) && (
                    <button
                      className="px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw] min-w-[5vw] bg-[#0066ff] text-white hover:bg-blue-700 cursor-pointer transition-colors"
                      onClick={handleSave}
                    >
                      Save
                    </button>
                  )}

                {MasterEdit && (
                  <button
                    className="px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw] bg-[#e8c917] text-white hover:bg-yellow-700 cursor-pointer transition-colors"
                    onClick={handleUpdate}
                  >
                    Update
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {previewFile && (
        <PreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      )}
    </>
  );
}

const HistoryView = ({
  documentHistory,
  costEntryHistory,
  activeTab,
  setActiveTab,
  formatToIndianDateTime,
  currencyOptions,
  handledownload,
  setPreviewFile,
  MasterEdit,
  handleDeleteHistory,
}) => {
  const [expandedDates, setExpandedDates] = useState({});
  const [employeeNames, setEmployeeNames] = useState({});

  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const pendingFetches = useRef(new Set());
  const fetchQueue = useRef([]);
  const fetchTimeoutRef = useRef(null);

  const tabs = [
    { id: "po", label: "Purchase Order" },
    { id: "invoice", label: "Invoice" },
    { id: "quotation", label: "Quotation" },
    { id: "costEntry", label: "Cost Entries" },
  ];

  const toggleDate = (date) => {
    setExpandedDates((prev) => ({
      ...prev,
      [date]: !prev[date],
    }));
  };

  const formatDateOnly = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const getFileIcon = (fileName) => {
    const ext = fileName.split(".").pop().toLowerCase();

    if (["png", "jpg", "jpeg"].includes(ext)) {
      return "/ActivityPopupLogos/file.webp";
    } else if (ext === "pdf") {
      return "/ActivityPopupLogos/pdf.webp";
    } else if (["doc", "docx"].includes(ext)) {
      return "/ActivityPopupLogos/docs.webp";
    } else {
      return "/ActivityPopupLogos/file.webp";
    }
  };

  const fetchEmployeeNameBatch = async (employeeIds) => {
    const uniqueIds = [...new Set(employeeIds)].filter(
      (id) => id && !employeeNames[id] && !pendingFetches.current.has(id)
    );

    if (uniqueIds.length === 0) return;

    setIsLoadingEmployees(true);
    uniqueIds.forEach((id) => pendingFetches.current.add(id));

    try {
      const fetchPromises = uniqueIds.map(async (employeeId) => {
        try {
          const response = await fetch(
            `${import.meta.env.VITE_API_BASE_URL}/Profile/${employeeId}`
          );
          const result = await response.json();

          return {
            id: employeeId,
            name: result.data?.employeeName || "Unknown User",
            profile: result.data?.profile || "",
          };
        } catch (error) {
          console.error(`Error fetching employee ${employeeId}:`, error);
          return {
            id: employeeId,
            name: "Unknown User",
            profile: "",
          };
        }
      });

      const results = await Promise.all(fetchPromises);

      setEmployeeNames((prev) => {
        const newNames = { ...prev };
        results.forEach(({ id, name, profile }) => {
          newNames[id] = { name, profile };
        });
        return newNames;
      });
    } finally {
      uniqueIds.forEach((id) => pendingFetches.current.delete(id));
      setIsLoadingEmployees(false);
    }
  };

  const queueEmployeeFetch = (employeeId) => {
    if (
      !employeeId ||
      employeeNames[employeeId] ||
      pendingFetches.current.has(employeeId)
    ) {
      return;
    }

    fetchQueue.current.push(employeeId);

    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }

    fetchTimeoutRef.current = setTimeout(() => {
      const idsToFetch = [...fetchQueue.current];
      fetchQueue.current = [];
      fetchEmployeeNameBatch(idsToFetch);
    }, 50);
  };

  const UpdatedByInfo = ({ item }) => {
    const [updaterData, setUpdaterData] = useState({ name: "", profile: "" });

    useEffect(() => {
      if (item.updatedBy && item.updatedAt) {
        if (employeeNames[item.updatedBy]) {
          setUpdaterData(employeeNames[item.updatedBy]);
        } else {
          queueEmployeeFetch(item.updatedBy);
        }
      }
    }, [item.updatedBy]);

    useEffect(() => {
      if (item.updatedBy && employeeNames[item.updatedBy]) {
        setUpdaterData(employeeNames[item.updatedBy]);
      }
    }, [employeeNames, item.updatedBy]);

    if (!item.updatedBy || !item.updatedAt) return null;

    return (
      <div className="flex items-center gap-[0.4vw] text-gray-500 text-[0.75vw] mt-[0.1vw]">
        <div className="flex items-center gap-[0.5vw]">
          <div className="relative w-[1.7vw] h-[1.7vw]">
            {updaterData.profile ? (
              <>
                <img
                  src={`${import.meta.env.VITE_API_BASE_URL}${
                    updaterData.profile
                  }`}
                  alt={updaterData.name}
                  className="w-full h-full rounded-full object-cover mr-[0.4vw] border-gray-200 shadow-sm"
                  onError={(e) => {
                    e.target.style.display = "none";
                    e.target.nextSibling.style.display = "flex";
                  }}
                />
                <div className="hidden absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.85vw]">
                  {updaterData.name?.[0]?.toUpperCase() || "?"}
                </div>
              </>
            ) : (
              <div className="absolute inset-0 bg-blue-500 text-white rounded-full flex items-center justify-center font-medium text-[0.85vw]">
                {updaterData.name?.[0]?.toUpperCase() || "?"}
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <span className="text-[0.7vw] font-medium">
              {updaterData.name ||
                (isLoadingEmployees ? "Loading..." : "Unknown User")}
            </span>
            <span className="text-[0.6vw]">
              {formatToIndianDateTime(item.updatedAt)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderDocumentHistory = (docType, label) => {
    const doc = documentHistory[docType];

    if (!doc || !doc.history || doc.history.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500 text-[0.85vw]">
          No history available for {label}
        </div>
      );
    }

    const groupedByDate = doc.history.reduce((acc, item) => {
      const dateKey = formatDateOnly(item.createdAt);
      if (!acc[dateKey]) {
        acc[dateKey] = [];
      }
      acc[dateKey].push(item);
      return acc;
    }, {});

    const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
      return new Date(b) - new Date(a);
    });

    return (
      <div className="space-y-4">
        {sortedDates.map((date, dateIdx) => (
          <div
            key={dateIdx}
            className="border border-gray-300 rounded-lg overflow-hidden"
          >
            <div
              className="flex justify-between items-center p-[0.7vw] bg-blue-50 cursor-pointer hover:bg-blue-100 transition-colors"
              onClick={() => toggleDate(`${docType}-${date}`)}
            >
              <h3 className="font-normal text-[0.9vw] text-gray-800">{date}</h3>
              <div className="flex items-center gap-2">
                <span className="text-[0.75vw] text-gray-600">
                  {groupedByDate[date].length}{" "}
                  {groupedByDate[date].length === 1 ? "record" : "records"}
                </span>
                <svg
                  className={`w-[1vw] h-[1vw] transition-transform duration-300 ${
                    expandedDates[`${docType}-${date}`] ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>

            <div
              className={`transition-all duration-300 ease-in-out overflow-hidden ${
                expandedDates[`${docType}-${date}`]
                  ? "max-h-[2000px] opacity-100"
                  : "max-h-0 opacity-0"
              }`}
            >
              <div className="p-[0.7vw] space-y-4">
                {groupedByDate[date].map((item, idx) => {
                  const isFinalizedRecord =
                    doc.finalized?.historyId === item._id;

                  return (
                    <div
                      key={idx}
                      className={`border rounded-lg p-[0.7vw] shadow-sm ${
                        isFinalizedRecord
                          ? "bg-green-50 border-green-300 border-2"
                          : "bg-white border-gray-200"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-[0.6vw] flex-1">
                          <img
                            src={getFileIcon(item.filename)}
                            alt="file icon"
                            className="w-[2vw] h-[2vw]"
                          />
                          <div className="flex-1">
                            <div className="font-semibold text-[0.85vw] text-gray-800">
                              {item.filename}
                            </div>
                            <div className="text-gray-500 text-[0.75vw] mt-[0.1vw]">
                              Uploaded: {formatToIndianDateTime(item.createdAt)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-[0.9vw] min-h-full">
                          <div className="mr-[1vw]">
                            {" "}
                            <UpdatedByInfo item={item} />
                          </div>
                          <span
                            className={`px-[0.65vw] py-[0.2vw] min-w-[5.05vw] flex justify-center rounded-full text-white text-[0.75vw] font-medium ${
                              item.status === "accepted"
                                ? "bg-green-500"
                                : item.status === "denied"
                                ? "bg-red-500"
                                : "bg-yellow-500"
                            }`}
                          >
                            {item.status.charAt(0).toUpperCase() +
                              item.status.slice(1)}
                          </span>

                          <button
                            onClick={() =>
                              handledownload(item.path, item.filename)
                            }
                            className="hover:bg-gray-100 rounded-full transition-colors cursor-pointer hover:scale-110"
                            title="Download"
                          >
                            <img
                              src="/ActivityPopupLogos/Download.webp"
                              alt="download"
                              className="w-[1.6vw] h-[1.6vw]"
                            />
                          </button>

                          {item.status === "requested" && MasterEdit && (
                            <button
                              onClick={() => handleDeleteHistory(docType, idx)}
                              className="hover:bg-red-100 rounded-full transition-colors cursor-pointer hover:scale-110"
                              title="Delete"
                            >
                              <Trash2 className="w-[1vw] h-[1vw] cursor-pointer text-red-700" />
                            </button>
                          )}

                          <button
                            onClick={() =>
                              setPreviewFile({
                                filepath: item.path.replace(/^\//, ""),
                                filename: item.filename,
                              })
                            }
                            className="hover:bg-gray-100 rounded-full transition-colors cursor-pointer hover:scale-110"
                            title="Preview"
                          >
                            <EyeIcon />
                          </button>
                        </div>
                      </div>

                      {item.remarks && (
                        <div className="mt-[0.2vw] mx-[0.2vw] px-[0.6vw] py-[0.4vw] bg-gray-50 rounded border-l-4 border-blue-500">
                          <div className="text-[0.75vw] font-semibold text-gray-700 mb-[0.1vw]">
                            Reason:
                          </div>
                          <div className="text-[0.75vw] text-gray-600">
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
    );
  };

  const renderCostEntryHistory = () => {
    if (
      !costEntryHistory ||
      !costEntryHistory.history ||
      costEntryHistory.history.length === 0
    ) {
      return (
        <div className="text-center py-8 text-gray-500 text-[0.85vw]">
          No cost entry history available
        </div>
      );
    }

    const reversedHistory = [...costEntryHistory.history];

    const groupedByDate = reversedHistory.reduce((acc, item) => {
      const dateKey = formatDateOnly(item.createdAt);
      if (!acc[dateKey]) {
        acc[dateKey] = [];
      }
      acc[dateKey].push(item);
      return acc;
    }, {});

    const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
      return new Date(b) - new Date(a);
    });

    return (
      <div className="space-y-4">
        {sortedDates.map((date, dateIdx) => (
          <div
            key={dateIdx}
            className="border border-gray-300 rounded-lg overflow-hidden"
          >
            <div
              className="flex justify-between items-center p-[0.7vw] bg-blue-50 cursor-pointer hover:bg-blue-100 transition-colors"
              onClick={() => toggleDate(`costEntry-${date}`)}
            >
              <h3 className="font-normal text-[0.85vw] text-gray-800">
                {date}
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[0.75vw] text-gray-600">
                  {groupedByDate[date].length}{" "}
                  {groupedByDate[date].length === 1 ? "record" : "records"}
                </span>
                <svg
                  className={`w-[1vw] h-[1vw] transition-transform duration-300 ${
                    expandedDates[`costEntry-${date}`] ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </div>

            <div
              className={`transition-all duration-300 ease-in-out overflow-hidden ${
                expandedDates[`costEntry-${date}`]
                  ? "max-h-[100%] opacity-100"
                  : "max-h-0 opacity-0"
              }`}
            >
              <div className="p-[0.7vw] space-y-4">
                {groupedByDate[date].map((historyItem, idx) => {
                  const recordNumber = reversedHistory.indexOf(historyItem) + 1;
                  const isFinalizedRecord =
                    costEntryHistory.finalized?.historyId === historyItem._id;
                  const actualHistoryIndex =
                    costEntryHistory.history.indexOf(historyItem);

                  return (
                    <div
                      key={idx}
                      className={`border rounded-lg p-[0.7vw] shadow-sm ${
                        isFinalizedRecord
                          ? " bg-green-50 border-green-500 border-2"
                          : "bg-white border-gray-200"
                      }`}
                    >
                      <div className="flex justify-between mb-[0.4vw]">
                        <div className="flex-1">
                          <span className="font-semibold text-[0.9vw] text-gray-800">
                            Record {recordNumber}
                          </span>
                          <div className="text-gray-500 text-[0.75vw] mt-[0.1vw]">
                            Submitted:{" "}
                            {formatToIndianDateTime(historyItem.createdAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-[0.5vw]">
                          <div className="flex flex items-end gap-[0.8vw]">
                            <UpdatedByInfo item={historyItem} />

                            <span
                              className={`px-[0.65vw] py-[0.2vw] min-w-[5.05vw] max-w-[5.05vw] flex justify-center rounded-full text-white text-[0.75vw] font-medium ${
                                historyItem.status === "accepted"
                                  ? "bg-green-500"
                                  : historyItem.status === "denied"
                                  ? "bg-red-500"
                                  : "bg-yellow-500"
                              }`}
                            >
                              {historyItem.status.charAt(0).toUpperCase() +
                                historyItem.status.slice(1)}
                            </span>
                          </div>

                          {historyItem.status === "requested" && MasterEdit && (
                            <button
                              onClick={() =>
                                handleDeleteHistory(
                                  "costEntry",
                                  actualHistoryIndex
                                )
                              }
                              className="hover:bg-red-100 p-[0.3vw]  rounded-full transition-colors cursor-pointer hover:scale-110"
                              title="Delete"
                            >
                              <Trash2 className="w-[1vw] h-[1vw] cursor-pointer text-red-700" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className={`text-[0.8vw] mb-[0.4vw] `}>
                        <span className="font-semibold text-gray-700">
                          Cost Type:{" "}
                        </span>
                        <span className="text-gray-600">
                          {currencyOptions[historyItem.costType]} (
                          {historyItem.costType})
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-[0.75vw] border border-gray-200">
                          <thead>
                            <tr className="bg-gray-100">
                              <th className="border border-gray-300 px-[0.6vw] py-[0.4vw] text-left font-semibold">
                                Category
                              </th>
                              <th className="border border-gray-300 px-[0.6vw] py-[0.4vw] text-left font-semibold">
                                Item
                              </th>
                              <th className="border border-gray-300 px-[0.6vw] py-[0.4vw] text-right font-semibold">
                                Amount
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white">
                            {historyItem.items.map((item, i) => (
                              <tr key={i} className="hover:bg-gray-50">
                                <td className="border border-gray-300 px-[0.6vw] py-[0.4vw]">
                                  {item.category}
                                </td>
                                <td className="border border-gray-300 px-[0.6vw] py-[0.4vw]">
                                  {item.item}
                                </td>
                                <td className="border border-gray-300 px-[0.6vw] py-[0.4vw] text-right">
                                  {currencyOptions[historyItem.costType]}{" "}
                                  {item.amount}
                                </td>
                              </tr>
                            ))}
                            <tr className="bg-blue-50 font-semibold">
                              <td
                                colSpan="2"
                                className="border border-gray-300 px-[0.6vw] py-[0.4vw] text-right"
                              >
                                Total:
                              </td>
                              <td className="border border-gray-300 px-[0.6vw] py-[0.4vw] text-right">
                                {currencyOptions[historyItem.costType]}{" "}
                                {historyItem.items
                                  .reduce(
                                    (sum, item) =>
                                      sum + parseFloat(item.amount || 0),
                                    0
                                  )
                                  .toFixed(2)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {historyItem.remarks && (
                        <div className="mt-[0.8vw] px-[0.6vw] py-[0.4vw] bg-gray-50 rounded border-l-4 border-blue-500">
                          <div className="text-[0.75vw] font-semibold text-gray-700 mb-[0.1vw]">
                            Reason:
                          </div>
                          <div className="text-[0.75vw] text-gray-600">
                            {historyItem.remarks}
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
    );
  };

  return (
    <div className="max-h-[90%] h-[90%] flex flex-col relative">
      {isLoadingEmployees && (
        <div className="absolute top-0 left-0 right-0 z-50 bg-blue-50 bg-opacity-95 border-b-2 border-blue-200 shadow-md">
          <div className="flex items-center justify-center gap-[0.6vw] px-[1vw] py-[0.6vw]">
            <div className="w-[1vw] h-[1vw] border-[0.15vw] border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            <span className="text-[0.8vw] text-blue-700 font-medium">
              Loading history ...
            </span>
          </div>
        </div>
      )}

      <div className="flex border-b border-gray-200 px-[1vw]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-[1.2vw] py-[0.6vw] text-[0.85vw] font-medium transition-colors relative cursor-pointer ${
              activeTab === tab.id
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-gray-600 hover:text-gray-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-[1.3vw] text-black">
        {activeTab === "po" && renderDocumentHistory("po", "Purchase Order")}
        {activeTab === "invoice" && renderDocumentHistory("invoice", "Invoice")}
        {activeTab === "quotation" &&
          renderDocumentHistory("quotation", "Quotation")}
        {activeTab === "costEntry" && renderCostEntryHistory()}
      </div>
    </div>
  );
};

const AutoResizeTextarea = ({
  placeholder,
  value,
  onChange,
  readOnly = false,
}) => {
  const textareaRef = useRef(null);

  const handleChange = (e) => {
    onChange(e.target.value);
    const textarea = textareaRef.current;
    textarea.style.height = "auto";
    textarea.style.height = textarea.scrollHeight + "px";
  };

  return (
    <textarea
      ref={textareaRef}
      placeholder={placeholder}
      value={value}
      readOnly={readOnly}
      onChange={handleChange}
      className={`border border-gray-700 px-[0.8vw] py-[0.4vw] rounded-2xl
        text-[0.74vw] transition-all resize-none ${
          readOnly
            ? "cursor-not-allowed disabled"
            : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        }`}
      rows={1}
    />
  );
};

const Field = ({
  label,
  placeholder,
  type = "text",
  value,
  onChange,
  readOnly = false,
  multiline = false,
  className = "",
}) => {
  const isRequired = label.trim().endsWith("*");
  const labelText = isRequired ? label.trim().slice(0, -1) : label;
  return (
    <div className={`flex flex-col ${className}`}>
      <label
        className={`text-[0.85vw] text-black-900 ${
          isRequired ? "mb-[0.3vw]" : "mb-[0.5vw]"
        }`}
      >
        {labelText}
        {isRequired && (
          <span className="text-red-500 text-[1vw] ml-[0.2vw]">*</span>
        )}
      </label>
      {multiline ? (
        <AutoResizeTextarea
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          readOnly={readOnly}
        />
      ) : (
        <input
          type={type}
          placeholder={placeholder}
          value={value}
          readOnly={readOnly}
          onChange={(e) => onChange(e.target.value)}
          className={`border border-gray-700 px-[0.8vw] py-[0.4vw] rounded-full 
           text-[0.74vw] transition-all ${
             readOnly
               ? "cursor-not-allowed"
               : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
           }`}
        />
      )}
    </div>
  );
};

const SelectField1 = ({
  label,
  options,
  ids,
  value = "",
  onChange,
  disabled = false,
}) => {
  const isRequired = label.trim().endsWith("*");
  const labelText = isRequired ? label.trim().slice(0, -1) : label;
  return (
    <div className="flex flex-col">
      <label
        className={`text-[0.85vw] text-black-900 ${
          isRequired ? "mb-[0.3vw]" : "mb-[0.5vw]"
        }`}
      >
        {labelText}
        {isRequired && (
          <span className="text-red-500 text-[1vw] ml-[0.2vw]">*</span>
        )}
      </label>
      <select
        value={value}
        onChange={(e) => onChange && onChange(e.target.value)}
        disabled={disabled}
        className={`border border-gray-700 px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw] ${
          disabled
            ? "cursor-not-allowed"
            : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
        }`}
      >
        <option value="" disabled>
          Select Contact Person
        </option>

        {options.map((opt, i) => (
          <option key={ids[i]} value={ids[i]}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
};

const DocumentPreview = ({
  file,
  onRemove,
  isNew,
  visible,
  MasterEdit,
  onDownload,
}) => {
  const getFileIcon = () => {
    const fileName = isNew ? file.name : file.name || file.path;
    const ext = fileName.split(".").pop().toLowerCase();

    const fileUrl = isNew
      ? URL.createObjectURL(file)
      : `${import.meta.env.VITE_API_BASE_URL}${file.path}`;

    if (["png", "jpg", "jpeg"].includes(ext)) {
      return (
        <img
          src={fileUrl}
          alt="Preview"
          className="max-h-[1.3vw] w-auto object-contain rounded"
        />
      );
    } else if (ext === "pdf") {
      return (
        <img
          src="/ActivityPopupLogos/pdf.webp"
          alt="PDF File"
          className="max-h-[1.3vw] w-auto"
        />
      );
    } else if (["doc", "docx"].includes(ext)) {
      return (
        <img
          src="/ActivityPopupLogos/docs.webp"
          alt="Word File"
          className="max-h-[1.3vw] w-auto"
        />
      );
    } else {
      return (
        <img
          src="/ActivityPopupLogos/file.webp"
          alt="File"
          className="max-h-[1.3vw] w-auto"
        />
      );
    }
  };

  return (
    <div className="flex items-center border border-gray-300 rounded-lg p-[0.2vw] z-50">
      <div className="flex-1 text-[0.8vw] text-gray-700 truncate">
        {isNew ? file.name : file.name || "Uploaded Document"}
      </div>

      <div className="flex items-center space-x-2">
        {getFileIcon()}

        {isNew && (!visible || MasterEdit) && onRemove ? (
          <button
            onClick={onRemove}
            className="bg-red-500 text-white text-[0.75vw] px-[0.4vw] py-[0.2vw] rounded hover:bg-red-600 cursor-pointer transition-all duration-200"
          >
            ✕
          </button>
        ) : (
          onDownload && (
            <button onClick={onDownload} className="cursor-pointer">
              <img
                src="/ActivityPopupLogos/Download.webp"
                alt="download"
                className="max-h-[1.5vw] w-auto hover:scale-110 transition-transform"
              />
            </button>
          )
        )}
      </div>
    </div>
  );
};

const EyeIcon = () => (
  <svg
    className="w-[1vw] h-[1vw] text-gray-600"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {" "}
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>{" "}
    <circle cx="12" cy="12" r="3"></circle>{" "}
  </svg>
);
