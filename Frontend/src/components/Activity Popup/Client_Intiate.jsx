import { useEffect, useState, useRef } from "react";
import UploadBox from "../UploadDialogBox";
import { useNotification } from "../NotificationContext";

export default function ClientForm({
  onCancel,
  OpenId,
  MasterEdit,
  currentStage,
  uptoStage,
}) {
  const { notify } = useNotification();

  const [isViewMode, setViewMode] = useState(false);
  const [EditNextFollowupDate, setEditNextFollowupDate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    companyName: "",
    address: "",
    supplierLogo: null,
    website: "",
    manufacturersOf: "",
    industrySegment: "",
    projectName: "",
    projectCategory: "3D",
    projectDescription: "",
    nextFollowupDate: "",
    remarks: "",
    projectType: "External",
  });
  const [contacts, setContacts] = useState([
    { contactPerson: "", contactNumber: "", emailId: "", designation: "" },
  ]);

  const [categoryies, setCategoryies] = useState([]);

  useEffect(() => {
    if (currentStage === uptoStage) {
      setEditNextFollowupDate(true);
    }

    if (OpenId) {
      const loadData = async () => {
        try {
          setLoading(true);
          const res = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/InitiateInsert?clientId=${OpenId}`,
          );
          const data = await res.json();

          if (res.ok && data && Object.keys(data).length > 0) {
            setFormData((prev) => ({
              ...prev,
              ...data,
              clientId: data.clientId,
            }));

            setContacts([...data.contacts]);

            if (!MasterEdit) {
              setViewMode(true);
            }
          }
        } catch (err) {
          notify({
            title: "Error",
            message: err.message || "Failed to load client data.",
          });
        } finally {
          setLoading(false);
        }
      };
      loadData();
    }
  }, [isViewMode, OpenId, MasterEdit, currentStage, uptoStage, notify]);

  useEffect(() => {
    const fetchCategoryies = async () => {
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
        notify({ title: "Error", message: err.message });
      } finally {
      }
    };
    fetchCategoryies();
  }, []);

  const internalDetails = {
    companyName: "Akira Controls",
    address: "Ramanathapuram, Coimbatore",
    supplierLogo: "/Akira_logo.webp",
    website: "www.akira.com",
    manufacturersOf: "Products",
    industrySegment: "Services",
  };

  const handleContactChange = (index, field, value) => {
    if (!isViewMode) {
      const updatedContacts = [...contacts];
      updatedContacts[index][field] = value;
      setContacts(updatedContacts);
    }
  };

  const addContact = () => {
    setContacts([
      ...contacts,
      { contactPerson: "", contactNumber: "", emailId: "", designation: "" },
    ]);
  };

  const removeContact = (index) => {
    if (!isViewMode) {
      setContacts(contacts.filter((_, i) => i !== index));
    }
  };

  const handleInputChange = (field, value) => {
    if (!isViewMode) {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  const handleProjectTypeToggle = async (type) => {
    if (isViewMode) return;

    if (type === "Internal") {
      try {
        const response = await fetch(internalDetails.supplierLogo);
        const blob = await response.blob();
        const logoFile = new File([blob], "Akira_logo.webp", {
          type: blob.type,
        });

        setFormData((prev) => ({
          ...prev,
          projectType: type,
          companyName: internalDetails.companyName,
          address: internalDetails.address,
          supplierLogo: logoFile,
          website: internalDetails.website,
          manufacturersOf: internalDetails.manufacturersOf,
          industrySegment: internalDetails.industrySegment,
        }));
      } catch (error) {
        console.error("Error loading internal logo:", error);
        setFormData((prev) => ({
          ...prev,
          projectType: type,
          companyName: internalDetails.companyName,
          address: internalDetails.address,
          supplierLogo: null,
          website: internalDetails.website,
          manufacturersOf: internalDetails.manufacturersOf,
          industrySegment: internalDetails.industrySegment,
        }));
      }
    } else if (type === "External") {
      setFormData((prev) => ({
        ...prev,
        projectType: type,
        companyName: "",
        address: "",
        supplierLogo: null,
        website: "",
        manufacturersOf: "",
        industrySegment: "",
      }));
    }
  };

  const handleFileUpload = (file) => {
    if (!isViewMode) {
      setFormData((prev) => ({
        ...prev,
        supplierLogo: file,
      }));
    }
  };

  const validateForm = () => {
    // 1. Client Details Validation
    const clientRequiredFields = [
      { field: "companyName", label: "Company Name" },
    ];

    for (const item of clientRequiredFields) {
      const value = formData[item.field];
      if (!value || String(value).trim() === "") {
        notify({ title: "Warning", message: `Please enter ${item.label}` });
        return false;
      }
    }

    // 2. Contact Details Validation
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const hasAnyField =
        contact.contactPerson?.trim() ||
        contact.contactNumber?.trim() ||
        contact.emailId?.trim() ||
        contact.designation?.trim();

      if (!hasAnyField) {
        if (contacts.length === 1) {
          notify({
            title: "Warning",
            message: "Please fill in the required Contact Details.",
          });
          return false;
        } else {
          notify({
            title: "Warning",
            message: `Contact ${
              i + 1
            } is empty. Please either fill in the details or remove it.`,
          });
          return false;
        }
      } else {
        if (!contact.contactPerson || contact.contactPerson.trim() === "") {
          notify({
            title: "Warning",
            message: `Please enter Contact Person name for Contact ${i + 1}.`,
          });
          return false;
        }

        if (!contact.contactNumber || contact.contactNumber.trim() === "") {
          notify({
            title: "Warning",
            message: `Please enter Phone number for Contact ${i + 1}.`,
          });
          return false;
        }

        const mobileRegex = /^[0-9\s\-\+]{10,15}$/;
        if (!mobileRegex.test(contact.contactNumber.replace(/\s/g, ""))) {
          notify({
            title: "Warning",
            message: `Please enter a valid Phone number for Contact ${i + 1}.`,
          });
          return false;
        }

        if (contact.emailId && contact.emailId.trim() !== "") {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(contact.emailId)) {
            notify({
              title: "Warning",
              message: `Please enter a valid Email ID for Contact ${i + 1}.`,
            });
            return false;
          }
        }
      }
    }

    // 3. Project Details Validation
    const projectRequiredFields = [
      { field: "projectName", label: "Project Name" },
      { field: "projectDescription", label: "Project Description" },
    ];

    if (EditNextFollowupDate) {
      projectRequiredFields.push({
        field: "nextFollowupDate",
        label: "Next Followup Date",
      });
    }

    for (const item of projectRequiredFields) {
      const value = formData[item.field];
      if (!value || String(value).trim() === "") {
        notify({ title: "Warning", message: `Please enter ${item.label}` });
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    const submitData = new FormData();
    Object.keys(formData).forEach((key) => {
      if (formData[key] !== null && formData[key] !== "") {
        submitData.append(key, formData[key]);
      }
    });

    const userData =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    if (userData) {
      try {
        const parsed = JSON.parse(userData);
        submitData.set("employeeID", parsed.id);
      } catch (err) {
        console.error("Error parsing user data from sessionStorage", err);
      }
    }

    submitData.set("ContactDetails", JSON.stringify(contacts));

    let res;
    try {
      setLoading(true);

      let url = `${import.meta.env.VITE_API_BASE_URL}/InitiateInsert`;
      let method = "POST";

      if (formData.clientId) {
        url = `${import.meta.env.VITE_API_BASE_URL}/InitiateInsert/${
          formData.clientId
        }`;
        method = "PUT";
      }

      res = await fetch(url, {
        method,
        body: submitData,
      });

      const data = await res.json();

      if (res.ok) {
        notify({
          title: "Success",
          message: formData.clientId
            ? `Client Updated Successfully`
            : `Client Created Successfully\n ${data.message}`,
        });
        onCancel();
      } else {
        notify({
          title: "Error",
          message: data.error || "An unknown error occurred.",
        });
      }
    } catch (err) {
      const errorMessage = res ? (await res.json()).error : err.message;
      notify({
        title: "Error",
        message: errorMessage || "An unexpected error occurred.",
      });
    } finally {
      setLoading(false);
    }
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
      <div className="bg-white w-full max-w-9xl shadow-xl flex flex-col h-[84%] max-h-[84%]  text-black">
        <div className="flex-1 p-[1.2vw] h-[85%] max-h-[85%] overflow-auto ">
          <div className=" flex justify-between">
            <div className="ml-[0.3vw]">
              <span className="text-[1vw] font-semibold text-gray-700">
                {formData.projectType} Project
              </span>
            </div>
            <div
              className={`relative inline-flex rounded-full p-[0.3vw] transition-all duration-300 ${
                formData.projectType === "Internal"
                  ? "bg-green-500"
                  : "bg-purple-500"
              }`}
              style={{ minWidth: "5vw" }}
            >
              <button
                type="button"
                onClick={() => handleProjectTypeToggle("Internal")}
                disabled={isViewMode}
                className={`relative flex-1 px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                  formData.projectType === "Internal"
                    ? "bg-white text-green-600 shadow-md"
                    : "text-white hover:text-gray-200"
                } ${
                  isViewMode
                    ? "cursor-not-allowed opacity-70"
                    : "cursor-pointer"
                }`}
              >
                Internal
              </button>
              <button
                type="button"
                onClick={() => handleProjectTypeToggle("External")}
                disabled={isViewMode}
                className={`relative flex-1 px-[0.7vw] py-[0.2vw] text-[0.8vw] font-medium rounded-full transition-all duration-300 ${
                  formData.projectType === "External"
                    ? "bg-white text-purple-600 shadow-md"
                    : "text-white hover:text-gray-200"
                } ${
                  isViewMode
                    ? "cursor-not-allowed opacity-70"
                    : "cursor-pointer"
                }`}
              >
                External
              </button>
            </div>
          </div>

          <div className="space-y-[1.2vw] ">
            {/* --------------------Client Details---------------------*/}
            <div>
              <h3 className="text-[1vw] font-semibold text-black mt-1 inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/Person.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Client Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-2">
                {/* ----------------------Fields------------ */}
                <Field
                  label="Company Name *"
                  placeholder="Enter Company Name"
                  value={formData.companyName}
                  readOnly={isViewMode}
                  onChange={(value) => handleInputChange("companyName", value)}
                />

                <Field
                  label="Address"
                  placeholder="Enter Address..."
                  value={formData.address}
                  readOnly={isViewMode}
                  onChange={(value) => handleInputChange("address", value)}
                  multiline={true}
                />
                <div className="flex flex-col">
                  <label className="text-[0.85vw] text-black-900 mb-[0.5vw]">
                    Supplier Logo
                  </label>
                  <div className="relative inline-block">
                    <label
                      className={`border border-gray-700 rounded-full text-gray-400 flex justify-between items-center ${
                        isViewMode
                          ? "pointer-events-none opacity-90"
                          : "cursor-pointer"
                      }`}
                    >
                      <UploadBox
                        allowedTypes={[
                          ".doc",
                          ".docx",
                          ".webp",
                          ".jpg",
                          ".jpeg",
                          ".webp",
                        ]}
                        maxSizeMB={100}
                        readOnly={isViewMode}
                        placeholder="Upload Company Logo"
                        onFileSelect={(file) => handleFileUpload(file)}
                        FormType="1"
                      />
                    </label>

                    {formData.supplierLogo && (
                      <div className="absolute left-0 top-full mt-2 flex items-center border border-gray-300 rounded-lg p-2 z-50 w-full">
                        <div className="flex-1 2xl:text-sm text-xs text-gray-700 truncate">
                          {isViewMode || MasterEdit
                            ? "Uploaded Logo"
                            : formData.supplierLogo.name}
                        </div>

                        <div className="flex items-center space-x-2">
                          <img
                            src={
                              formData.supplierLogo instanceof File
                                ? URL.createObjectURL(formData.supplierLogo)
                                : `${import.meta.env.VITE_API_BASE_URL}${
                                    formData.supplierLogo
                                  }`
                            }
                            alt="Preview"
                            className="w-auto h-7 object-cover rounded"
                          />
                          {!isViewMode && (
                            <button
                              onClick={() =>
                                setFormData({ ...formData, supplierLogo: null })
                              }
                              className="bg-red-500 text-white 2xl:text-sm text-xs px-2 py-1 rounded hover:bg-red-600 cursor-pointer transition-all duration-200"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <Field
                  label="Website"
                  placeholder="Enter Website"
                  value={formData.website}
                  readOnly={isViewMode}
                  onChange={(value) => handleInputChange("website", value)}
                />
                <Field
                  label="Manufacturers Of"
                  placeholder="Enter Manufacturers Of .."
                  value={formData.manufacturersOf}
                  readOnly={isViewMode}
                  onChange={(value) =>
                    handleInputChange("manufacturersOf", value)
                  }
                />
                <Field
                  label="Industry Segment"
                  placeholder="Enter Industry Segment"
                  value={formData.industrySegment}
                  readOnly={isViewMode}
                  onChange={(value) =>
                    handleInputChange("industrySegment", value)
                  }
                />
              </div>
            </div>

            {/* -------------Contact Details------------------- */}
            <div>
              <h3 className="text-[1vw] font-semibold text-black mt-1 inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/Phone.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Contact Details
              </h3>

              {contacts.map((contact, index) => (
                <div
                  key={index}
                  className={`relative grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4  pt-2 2xl:pt-3  ${
                    index > 0 ? "border-t border-gray-300 2xl:mt-4 mt-3" : ""
                  }`}
                >
                  {index > 0 && !isViewMode && !MasterEdit && (
                    <button
                      type="button"
                      className={`absolute top-1 right-2 cursor-pointer text-red-500 hover:text-red-600 hover:bg-red-100 rounded-full p-1 transition-colors ${
                        isViewMode || MasterEdit
                          ? "opacity-50 cursor-not-allowed"
                          : ""
                      }`}
                      onClick={() => removeContact(index)}
                    >
                      <XIcon />
                    </button>
                  )}

                  <Field
                    label={`Contact Person ${index + 1} *`}
                    placeholder="Enter Contact Person"
                    value={contact.contactPerson}
                    readOnly={isViewMode}
                    onChange={(value) =>
                      handleContactChange(index, "contactPerson", value)
                    }
                  />

                  <Field
                    label="Phone number *"
                    placeholder="Eg : 12345 67890"
                    value={contact.contactNumber}
                    readOnly={isViewMode}
                    onChange={(value) =>
                      handleContactChange(index, "contactNumber", value)
                    }
                  />

                  <Field
                    label="Email ID"
                    placeholder="Eg : mail@gmail.com"
                    type="email"
                    value={contact.emailId}
                    readOnly={isViewMode}
                    onChange={(value) =>
                      handleContactChange(index, "emailId", value)
                    }
                  />

                  <Field
                    label="Designation"
                    placeholder="Enter Designation"
                    value={contact.designation}
                    readOnly={isViewMode}
                    onChange={(value) =>
                      handleContactChange(index, "designation", value)
                    }
                  />
                </div>
              ))}

              {!isViewMode && !MasterEdit && (
                <button
                  type="button"
                  onClick={addContact}
                  className={`flex items-center mt-4 px-[0.6vw] py-[0.3vw] rounded-full border border-gray-700 text-[0.7vw] text-white bg-gray-700 hover:bg-gray-900 cursor-pointer `}
                >
                  <span className="text-[0.76vw] mr-[0.3vw]">+</span> Add
                  Contact
                </button>
              )}
            </div>

            {/* -------------------------Project------------------------ */}
            <div>
              <h3 className="text-[1vw] font-semibold text-black mt-1 inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/Project.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Project
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-2">
                <Field
                  label="Project name *"
                  placeholder="Enter Project Name"
                  value={formData.projectName}
                  readOnly={isViewMode}
                  onChange={(value) => handleInputChange("projectName", value)}
                />
                <Field
                  label="Project Description *"
                  placeholder="Enter Project Description"
                  value={formData.projectDescription}
                  readOnly={isViewMode}
                  onChange={(value) =>
                    handleInputChange("projectDescription", value)
                  }
                  multiline={true}
                />
                <div className="flex flex-col">
                  <label className="mb-[0.5vw] text-[0.85vw] text-black-900">
                    Project Category
                  </label>
                  <select
                    className={`border border-gray-700 px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw] ${
                      isViewMode ? "cursor-not-allowed" : "text-gray-700"
                    }`}
                    value={formData.projectCategory}
                    disabled={isViewMode}
                    onChange={(e) =>
                      handleInputChange("projectCategory", e.target.value)
                    }
                  >
                    <option value="" disabled>
                      Select Project Category
                    </option>
                    {categoryies.length > 0 ? (
                      categoryies.map((category) => (
                        <option key={category._id} value={category.category}>
                          {category.category}
                        </option>
                      ))
                    ) : (
                      <option value="" disabled>
                        No categoryies available
                      </option>
                    )}
                  </select>
                </div>

                {EditNextFollowupDate && (
                  <div className="flex flex-col">
                    <label className="mb-1 text-[0.85vw] text-black-900">
                      Next Followup Date{" "}
                      <span className="text-red-500 text-[1vw] ml-[0.2vw]">
                        *
                      </span>
                    </label>
                    <input
                      placeholder="12-07-2025"
                      type="date"
                      className={`border border-gray-700 px-[0.8vw] py-[0.4vw] rounded-full text-[0.74vw] ${
                        isViewMode ? "cursor-not-allowed" : "text-gray-900"
                      }`}
                      value={formData.nextFollowupDate}
                      readOnly={isViewMode}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) =>
                        handleInputChange("nextFollowupDate", e.target.value)
                      }
                    />
                  </div>
                )}
                <Field
                  label="Remarks"
                  placeholder="Enter Remarks"
                  value={formData.remarks}
                  readOnly={isViewMode}
                  onChange={(value) => handleInputChange("remarks", value)}
                  multiline={true}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="p-2 sm:p-3 md:p-4 h-[15%] bg-white flex justify-end  items-center">
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="px-[1.2vw] py-[0.44vw] rounded-full text-[0.74vw] text-gray-600 bg-gray-200 hover:bg-gray-300 cursor-pointer transition-colors"
              onClick={onCancel}
            >
              {isViewMode ? "Close" : "Cancel"}
            </button>

            {(!isViewMode || MasterEdit) && (
              <button
                className={`px-[1.2vw] py-[0.44vw] rounded-full text-[0.74vw] ${
                  MasterEdit
                    ? "bg-[#e8c917] hover:bg-yellow-700"
                    : "bg-[#0066ff] hover:bg-blue-700"
                } text-white cursor-pointer transition-colors`}
                onClick={() => {
                  handleSubmit();
                }}
              >
                {MasterEdit ? "Update" : "Create"}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

const AutoResizeTextarea = ({
  placeholder,
  value,
  onChange,
  readOnly = false,
}) => {
  const textareaRef = useRef(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = textarea.scrollHeight + "px";
    }
  }, [value]);

  const handleChange = (e) => {
    onChange(e.target.value);
  };

  return (
    <textarea
      ref={textareaRef}
      placeholder={placeholder}
      value={value}
      readOnly={readOnly}
      onChange={handleChange}
      className={`border border-gray-700 px-[0.8vw] py-[0.4vw] rounded-lg 
        text-[0.74vw] transition-all resize-none ${
          readOnly
            ? "cursor-not-allowed"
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
}) => {
  const isRequired = label.trim().endsWith("*");
  const labelText = isRequired ? label.trim().slice(0, -1) : label;

  return (
    <div className="flex flex-col">
      <label
        className={`text-[0.85vw] text-black-900 ${
          isRequired ? "mb-[0.3vw]" : "mb-[0.5vw]"
        } `}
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

const XIcon = () => (
  <svg
    className="w-[1.2vw] h-[1.2vw]"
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
