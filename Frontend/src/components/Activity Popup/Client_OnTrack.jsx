import { useState, useEffect, useRef } from "react";
import UploadBox from "../UploadDialogBox";
import { useNotification } from "../NotificationContext";
import handleExportMOMPDF from "./handleExportMOMPDF ";

export default function ClientProgressForm({
  onCancel,
  OpenId,
  currentStage,
  uptoStage,
  MasterEdit,
}) {
  const { notify } = useNotification();

  const [employeeID, setEmployeeID] = useState(null);
  const [viewMode, setViewMode] = useState(false);
  const [EditNextFollowupDate, setEditNextFollowupDate] = useState(false);
  const [UpdateNextFollowupDate, setUpdateNextFollowupDate] = useState({});
  const [contactPersons, setContactPersons] = useState([]);
  const [addContacts, setaddContacts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState([]);
  const [accessIDs, setAccessIDs] = useState([]);
  const [showMOMModal, setShowMOMModal] = useState(false);

  const [viewMOMMode, setViewMOMMode] = useState(false);

  const [formData, setFormData] = useState({
    clientId: OpenId,
    remarks: "",
    nextFollowupDate: "",
    contactPersonID: "",
    dropStatus: 0,
    employeeId: employeeID,
    proposalDocument: [],
    mom: null,
  });

  const emptyMomData = {
    date: "",
    startTime: "",
    endTime: "",
    agenda: "",
    clientResponsibilities: "",
    hostResponsibilities: "",
    finalOutcome: "",
  };

  const [momData, setMomData] = useState(emptyMomData);

  const [ProjectDetails, setProjectDetails] = useState({
    companyName: "",
    projectName: "",
    projectDescription: "",
    projectRemarks: "",
    createdAt: "",
    empId: "",
  });

  const [ContactPersonDetails, setContactDetails] = useState({
    contactperson: "",
    phoneNumber: "",
    emailId: "",
    designation: "",
  });

  const handleProjectStatusChange = (e) => {
    const newStatus = e.target.value;
    setFormData((prev) => ({
      ...prev,
      dropStatus: newStatus,
    }));
  };

  const handleContactChange = (index, field, value) => {
    const updatedContacts = [...addContacts];
    updatedContacts[index][field] = value;
    setaddContacts(updatedContacts);
  };

  const addContact = () => {
    setaddContacts([
      ...addContacts,
      { contactPerson: "", contactNumber: "", emailId: "", designation: "" },
    ]);
  };

  const removeContact = (index) => {
    setaddContacts(addContacts.filter((_, i) => i !== index));
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleFileUpload = (files) => {
    const fileArray = Array.isArray(files) ? files : [files];
    setFormData((prev) => ({
      ...prev,
      proposalDocument: [...prev.proposalDocument, ...fileArray],
    }));
  };

  const removeFile = (index) => {
    setFormData((prev) => ({
      ...prev,
      proposalDocument: prev.proposalDocument.filter((_, i) => i !== index),
    }));
  };

  const handleMomInputChange = (field, value) => {
    setMomData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSaveMOM = () => {
    setFormData((prev) => ({
      ...prev,
      mom: momData,
    }));

    setShowMOMModal(false);
  };

  const handleUpdateNextFollowupDate = (date, id) => {
    setUpdateNextFollowupDate({
      nextFollowupDate: date,
      RecordId: id,
    });
  };

  const validateForm = () => {
    if (!formData.contactPersonID || formData.contactPersonID === "") {
      notify({
        title: "Warning",
        message: "Please select a contact person from the dropdown",
      });
      return false;
    }

    if (!formData.nextFollowupDate || formData.nextFollowupDate === "") {
      notify({
        title: "Warning",
        message: "Please select next follow-up date",
      });
      return false;
    }

    if (addContacts.length > 0) {
      for (let i = 0; i < addContacts.length; i++) {
        const contact = addContacts[i];

        if (!contact.contactPerson || contact.contactPerson.trim() === "") {
          notify({
            title: "Warning",
            message: `Please enter contact person name for contact ${i + 1}`,
          });
          return false;
        }

        if (!contact.contactNumber || contact.contactNumber.trim() === "") {
          notify({
            title: "Warning",
            message: `Please enter phone number for contact ${i + 1}`,
          });
          return false;
        }

        const phoneRegex = /^[0-9\s\-\+\(\)]+$/;
        if (!phoneRegex.test(contact.contactNumber.trim())) {
          notify({
            title: "Warning",
            message: `Please enter a valid phone number for contact ${i + 1}`,
          });
          return false;
        }

        if (contact.emailId && contact.emailId.trim() !== "") {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(contact.emailId.trim())) {
            notify({
              title: "Warning",
              message: `Please enter a valid email address for contact ${
                i + 1
              }`,
            });
            return false;
          }
        }
      }
    }

    return true;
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

    if (currentStage < uptoStage && !MasterEdit) {
      setViewMode(true);
    }

    if (currentStage === uptoStage) {
      setEditNextFollowupDate(true);
    }

    if (OpenId) {
      const loadProgressData = async () => {
        setLoading(true);
        try {
          const res = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_on_track?clientId=${OpenId}`
          );

          const ProjectDetails = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/InitiateInsert?clientId=${OpenId}`
          );

          const data = await res.json();

          const ProjectData = await ProjectDetails.json();

          setProjectDetails({
            companyName: ProjectData.companyName || "",
            projectName: ProjectData.projectName || "",
            projectDescription: ProjectData.projectDescription || "",
            projectRemarks: ProjectData.remarks || "",
            createdAt: ProjectData.createdAt
              ? new Date(ProjectData.createdAt).toISOString().split("T")[0]
              : "",
              empId: ProjectData.employeeID || "",
          });

          if (
            ProjectData.accessGrantedTo &&
            ProjectData.accessGrantedTo.length > 0
          ) {
            setAccessIDs(
              ProjectData.accessGrantedTo.map((item) => item.employeeId)
            );
          }

          const contactPersons = (data.ContactPersons || []).map((item) => ({
            contactPerson: item.contactPerson,
            emailId: item.emailId,
            designation: item.designation,
            contactNumber: item.contactNumber,
            id: item._id,
          }));

          setContactPersons(contactPersons);

          const records = (data.OnTrack || [])
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map((item) => {
              const createdDate = new Date(item.createdAt);
              const formattedDate = createdDate.toLocaleDateString("en-GB");
              return {
                contactPerson: item.contactPerson,
                phone: item.contactNumber || "-",
                remarks: item.remarks || "-",
                created: formattedDate,
                nextFollowupDate: item.nextFollowupDate,
                id: item._id,
                proposalDocument: item.proposalDocument || [],
                mom: item.mom || null,
              };
            });

          setRecords(records);

          if (records && records.length > 0) {
            setUpdateNextFollowupDate({
              nextFollowupDate: records[0].nextFollowupDate,
              RecordId: records[0].id,
            });
          }
        } catch (error) {
          console.error("Error loading progress data:", error);
        } finally {
          setLoading(false);
        }
      };

      loadProgressData();
    }
  }, [OpenId]);

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const formDataToSend = new FormData();

      if (formData.proposalDocument && formData.proposalDocument.length > 0) {
        formData.proposalDocument.forEach((file) => {
          formDataToSend.append("proposalDocument", file);
        });
      }

      const submitData = {
        clientId: formData.clientId,
        remarks: formData.remarks,
        nextFollowupDate: formData.nextFollowupDate,
        contactPersonID: formData.contactPersonID,
        dropStatus: formData.dropStatus,
        employeeId: formData.employeeId,
        mom: formData.mom,
      };

      formDataToSend.append("SubmitData", JSON.stringify(submitData));
      formDataToSend.append("ContactPersons", JSON.stringify(addContacts));

      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/client_on_track`,
        {
          method: "POST",
          body: formDataToSend,
        }
      );

      const data = await res.json();
      if (res.ok) {
        notify({
          title: "Success",
          message: "Progress data saved successfully",
        });
        onCancel();
      } else {
        notify({
          title: "Error",
          message: data.error,
        });
      }
    } catch (error) {
      notify({
        title: "Error",
        message: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (
      !UpdateNextFollowupDate.nextFollowupDate ||
      UpdateNextFollowupDate.nextFollowupDate === ""
    ) {
      notify({
        title: "Warning",
        message: "Please select next follow-up date",
      });
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/client_on_track`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nextFollowupDate: UpdateNextFollowupDate.nextFollowupDate,
            id: UpdateNextFollowupDate.RecordId,
          }),
        }
      );

      const data = await res.json();

      if (res.ok) {
        notify({
          title: "Success",
          message: "Updated Next Followup date",
        });
        onCancel();
      } else {
        notify({
          title: "Error",
          message: data.error,
        });
      }
    } catch (error) {
      notify({
        title: "Error",
        message: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleFileDownload = async (filePath, fileName) => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}${filePath}`
      );
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = fileName || "document";

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.URL.revokeObjectURL(url);
    } catch (err) {
      notify({
        title: "Error",
        message: `Download failed: ${err.message}`,
      });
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
      <div className="bg-white w-full max-w-9xl shadow-xl flex flex-col h-[84%] max-h-[84%] text-black">
        <div className="flex-1 p-[0.8vw] h-[90%] max-h-[90%] overflow-auto">
          <div>
            <h3 className="text-[1vw] font-semibold text-black 2xl:mb-2 mb-1 inline-flex items-center gap-1">
              <img
                src="/ActivityPopupLogos/ProgressMonitoring.svg"
                alt="icon"
                className="w-[1.2vw] h-[1.2vw]"
              />
              Project Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-4">
              <Field
                label="Company Name"
                value={ProjectDetails.companyName}
                readOnly={true}
                multiline={true}
              />
              <Field
                label="Project Name"
                value={ProjectDetails.projectName}
                readOnly={true}
                multiline={true}
              />
              <Field
                label="Project Description"
                value={ProjectDetails.projectDescription}
                readOnly={true}
                multiline={true}
                className="md:col-span-2"
              />
              <Field
                label="Remarks"
                value={ProjectDetails.projectRemarks}
                readOnly={true}
                multiline={true}
              />
              <DateField
                label="Initiate Followup Date"
                value={ProjectDetails.createdAt}
                disabled={true}
              />
            </div>
          </div>

          {!viewMode && !MasterEdit ? (
            <div className="mt-[1.2vw]">
              <h3 className="text-[1vw] font-semibold text-black mb-2 inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/Report.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Tracking Report
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <SelectField
                  label="Contact Person Name *"
                  options={contactPersons.map((c) => c.contactPerson)}
                  ids={contactPersons.map((c) => c.id)}
                  value={formData.contactPersonID || ""}
                  onChange={(value) => {
                    const selected = contactPersons.find((c) => c.id === value);
                    if (selected) {
                      setContactDetails({
                        contactperson: selected.contactPerson,
                        phoneNumber: selected.contactNumber,
                        emailId: selected.emailId,
                        designation: selected.designation,
                      });
                      setFormData((prev) => ({
                        ...prev,
                        contactPersonID: selected.id,
                      }));
                    }
                  }}
                />

                <Field
                  label="Phone Number"
                  value={ContactPersonDetails.phoneNumber}
                  readOnly={true}
                />

                <Field
                  label="Email ID"
                  value={ContactPersonDetails.emailId}
                  readOnly={true}
                />
                <Field
                  label="Designation"
                  value={ContactPersonDetails.designation}
                  readOnly={true}
                />
              </div>

              <div className="mt-4">
                {addContacts.map((contact, index) => (
                  <div
                    key={index}
                    className="relative grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 pt-2 2xl:pt-3 border-t border-gray-300 2xl:mt-4 mt-3"
                  >
                    <div
                      className="absolute top-1 right-2 cursor-pointer text-gray-500 hover:text-red-600 hover:bg-red-100 rounded-full p-[0.3vw] text-[0.75vw] transition-colors"
                      onClick={() => removeContact(index)}
                    >
                      ❌
                    </div>

                    <Field
                      label="Contact Person *"
                      placeholder="Enter Contact Person"
                      value={contact.contactPerson}
                      onChange={(value) =>
                        handleContactChange(index, "contactPerson", value)
                      }
                    />

                    <Field
                      label="Phone number *"
                      placeholder="Eg : 12345 67890"
                      value={contact.contactNumber}
                      onChange={(value) =>
                        handleContactChange(index, "contactNumber", value)
                      }
                    />

                    <Field
                      label="Email ID"
                      placeholder="Eg : mail@gmail.com"
                      type="email"
                      value={contact.emailId}
                      onChange={(value) =>
                        handleContactChange(index, "emailId", value)
                      }
                    />

                    <Field
                      label="Designation"
                      placeholder="Enter Designation"
                      value={contact.designation}
                      onChange={(value) =>
                        handleContactChange(index, "designation", value)
                      }
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addContact}
                className="flex items-center mt-[0.4vw] px-[0.7vw] py-[0.3vw] rounded-full border border-gray-700 text-[0.7vw] text-white bg-gray-700 hover:bg-gray-900 cursor-pointer"
              >
                <span className="mr-2">+</span> Add Contact
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <SelectField1
                  label="Project Status"
                  options={["On going", "Canceled", "Pending"]}
                  defaultValue="Select status"
                  value={formData.dropStatus}
                  onChange={handleProjectStatusChange}
                />

                <div className="flex flex-col relative">
                  <label className="text-[0.85vw] text-black-900 mb-[0.5vw]">
                    Proposal Document
                  </label>
                  <div className="space-y-2">
                    <label className="border border-gray-700 rounded-full text-gray-400 flex justify-between items-center">
                      <UploadBox
                        allowedTypes={[
                          ".doc",
                          ".docx",
                          ".webp",
                          ".jpg",
                          ".jpeg",
                          ".webp",
                          ".pdf",
                        ]}
                        maxSizeMB={10}
                        placeholder="Upload Proposal Document"
                        onFileSelect={(file) => handleFileUpload(file)}
                      />
                    </label>

                    {formData.proposalDocument.length > 0 && (
                      <div className="absolute border border-gray-300 rounded-lg p-[0.5vw] bg-white z-10">
                        <div className="text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                          Proposal Files ({formData.proposalDocument.length})
                        </div>
                        <div className="max-h-[3vw] overflow-y-auto space-y-[0.3vw]">
                          {formData.proposalDocument.map((file, index) => (
                            <FilePreview
                              key={index}
                              file={file}
                              onRemove={removeFile}
                              index={index}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <Field
                  label="Remarks "
                  placeholder="Enter Remarks"
                  multiline={true}
                  value={formData.remarks}
                  onChange={(value) => handleInputChange("remarks", value)}
                />

                <DateField
                  label="Next Follow-up Date *"
                  value={formData.nextFollowupDate}
                  onChange={(value) =>
                    handleInputChange("nextFollowupDate", value)
                  }
                />
              </div>

              <div className="mt-[1vw]">
                {!formData.mom ? (
                  <button
                    type="button"
                    onClick={() => {
                      // Reset to empty state and set today's date
                      const today = new Date().toISOString().split("T")[0];
                      setMomData({ ...emptyMomData, date: today });
                      setViewMOMMode(false);
                      setShowMOMModal(true);
                    }}
                    className="px-[0.9vw] py-[0.35vw] rounded-full bg-purple-600 text-white hover:bg-purple-700 cursor-pointer text-[0.7vw]"
                  >
                    Add Minutes of Meeting
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 text-green-600 text-[0.75vw]">
                      <svg
                        className="w-[1.2vw] h-[1.2vw]"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMomData(formData.mom);
                        setViewMOMMode(false);
                        setShowMOMModal(true);
                      }}
                      className="px-[0.7vw] py-[0.25vw] rounded-full bg-blue-600 text-white hover:bg-blue-700 cursor-pointer text-[0.65vw]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({
                          ...prev,
                          mom: null,
                        }));
                        setMomData(emptyMomData);
                      }}
                      className="px-[0.7vw] py-[0.25vw] rounded-full bg-red-600 text-white hover:bg-red-700 cursor-pointer text-[0.65vw]"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : MasterEdit && EditNextFollowupDate ? (
            <div className="mt-6">
              <h3 className="text-[1vw] font-semibold text-black mb-2 inline-flex items-center gap-1">
                <img
                  src="/ActivityPopupLogos/Report.svg"
                  alt="icon"
                  className="w-[1.2vw] h-[1.2vw]"
                />
                Edit Next Followup Date
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <DateField
                  label="Next Follow-up Date *"
                  value={UpdateNextFollowupDate.nextFollowupDate}
                  onChange={(value) =>
                    handleUpdateNextFollowupDate(value, records[0]?.id)
                  }
                />
              </div>
            </div>
          ) : null}

          <div className="mt-6">
            <h3 className="text-[1vw] font-semibold text-black mb-[0.3vw] inline-flex items-center gap-1">
              <img
                src="/ActivityPopupLogos/Report.svg"
                alt="icon"
                className="w-[1.2vw] h-[1.2vw]"
              />
              Existing Followups
            </h3>
            <div className="rounded-lg overflow-hidden border border-gray-300">
              <table className="table-auto border-collapse w-full">
                <thead className="bg-[#E2EBFF] text-[0.80vw] text-black-700">
                  <tr>
                    <th className="p-[0.4vw] border border-gray-300">
                      Contact Person
                    </th>
                    <th className="p-[0.4vw] border border-gray-300">
                      Phone Number
                    </th>
                    <th className="p-[0.4vw] border border-gray-300">
                      Remarks
                    </th>
                    <th className="p-[0.4vw] border border-gray-300">
                      Followup Date
                    </th>
                    <th className="p-[0.4vw] border border-gray-300">
                      Proposal Documents
                    </th>
                    <th className="p-[0.4vw] border border-gray-300">MOM</th>
                  </tr>
                </thead>
                <tbody className="text-[0.75vw]">
                  {records.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="text-center p-3 border border-gray-300"
                      >
                        No records found
                      </td>
                    </tr>
                  ) : (
                    records.map((rec, i) => (
                      <tr key={i}>
                        <td className="p-[0.4vw] border border-gray-300">
                          {rec.contactPerson}
                        </td>
                        <td className="p-[0.4vw] border border-gray-300">
                          {rec.phone}
                        </td>
                        <td className="p-[0.4vw] border border-gray-300">
                          {rec.remarks}
                        </td>
                        <td className="p-[0.4vw] border border-gray-300">
                          {rec.created}
                        </td>

                        <td className="p-[0.4vw] border border-gray-300 text-center">
                          {rec.proposalDocument &&
                          rec.proposalDocument.length > 0 ? (
                            <div className="flex flex-col gap-[0.3vw] items-center">
                              {rec.proposalDocument.map((doc, idx) => {
                                // Handle both old format (string) and new format (object)
                                const fileName = doc.originalName || doc.split("/").pop();
                                const filePath = doc.path || doc;
                                return (
                                  <button
                                    key={idx}
                                    onClick={() =>
                                      handleFileDownload(filePath, fileName)
                                    }
                                    className="cursor-pointer transition-transform flex items-center gap-[1vw]"
                                    title={`Download ${fileName}`}
                                  >
                                    <span className="text-[0.75vw] text-gray-700 truncate max-w-[15vw]">
                                      {fileName}
                                    </span>
                                    <img
                                      src="/ActivityPopupLogos/Download.webp"
                                      alt="download"
                                      className="max-h-[1.5vw] w-auto hover:scale-110"
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>

                        <td className="p-[0.4vw] border border-gray-300 text-center align-middle">
                          {rec.mom ? (
                            <div className="flex items-center justify-center gap-[0.5vw]">
                              <button
                                onClick={() => {
                                  setMomData(rec.mom);
                                  setViewMOMMode(true);
                                  setShowMOMModal(true);
                                }}
                                className="px-[0.6vw] py-[0.2vw] rounded-full bg-purple-600 text-white hover:bg-purple-700 cursor-pointer text-[0.65vw]"
                              >
                                View
                              </button>
                              <img
                                src="/ActivityPopupLogos/Download.webp"
                                alt="download"
                                className="max-h-[1.5vw] w-auto hover:scale-110 cursor-pointer"
                                title="Download MOM as PDF"
                                onClick={() =>
                                  handleExportMOMPDF(
                                    rec.mom,
                                    ProjectDetails,
                                    notify
                                  )
                                }
                              />
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="flex justify-end items-center gap-3 h-[10%] px-[1vw] ">
          <button
            className="px-[1vw] py-[0.33vw] rounded-full text-[0.75vw] text-gray-600 bg-gray-200 hover:bg-gray-300 cursor-pointer"
            onClick={onCancel}
          >
            Cancel
          </button>

          {(!viewMode && !MasterEdit && (accessIDs.includes(employeeID) || ProjectDetails.empId===employeeID) ) && (
            <button
              className="px-[1vw] py-[0.33vw] rounded-full text-[0.75vw] bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
              onClick={handleSave}
            >
              Save
            </button>
          )}

          {MasterEdit && EditNextFollowupDate && (
            <button
              className="px-[1vw] py-[0.33vw] rounded-full text-[0.75vw] bg-yellow-500 text-white hover:bg-yellow-600 cursor-pointer"
              onClick={handleUpdate}
            >
              Update
            </button>
          )}
        </div>
      </div>

      {showMOMModal && (
        <div
          className="fixed inset-0 bg-black/25 backdrop-blur-[0.1px] text-black flex items-center justify-center z-50"
          onClick={() => {
            if (!viewMOMMode) {
              setMomData(emptyMomData);
            }
            setShowMOMModal(false);
            setViewMOMMode(false);
          }}
        >
          <div
            className="bg-white rounded-lg p-[1vw] w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-[0.9vw] font-semibold mb-[0.7vw]">
              Minutes of Meeting (MOM) {viewMOMMode && "- View Only"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-h-[40vh] p-[0.4vw] overflow-y-auto">
              <DateField
                label="Date "
                value={momData.date}
                onChange={(value) => handleMomInputChange("date", value)}
                disabled={viewMOMMode}
              />

              <Field
                label="Start Time "
                type="time"
                value={momData.startTime}
                onChange={(value) => handleMomInputChange("startTime", value)}
                readOnly={viewMOMMode}
              />

              <Field
                label="End Time "
                type="time"
                value={momData.endTime}
                onChange={(value) => handleMomInputChange("endTime", value)}
                readOnly={viewMOMMode}
              />

              <Field
                label="Agenda "
                placeholder="Enter meeting agenda"
                multiline={true}
                value={momData.agenda}
                onChange={(value) => handleMomInputChange("agenda", value)}
                className="md:col-span-3"
                readOnly={viewMOMMode}
              />

              <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field
                  label="Client Responsibilities"
                  placeholder="Enter client responsibilities"
                  multiline
                  value={momData.clientResponsibilities}
                  onChange={(value) =>
                    handleMomInputChange("clientResponsibilities", value)
                  }
                  readOnly={viewMOMMode}
                />

                <Field
                  label="Host Responsibilities"
                  placeholder="Enter host responsibilities"
                  multiline
                  value={momData.hostResponsibilities}
                  onChange={(value) =>
                    handleMomInputChange("hostResponsibilities", value)
                  }
                  readOnly={viewMOMMode}
                />
              </div>

              <Field
                label="Final Outcome "
                placeholder="Enter final outcome"
                multiline={true}
                value={momData.finalOutcome}
                onChange={(value) =>
                  handleMomInputChange("finalOutcome", value)
                }
                className="md:col-span-3"
                readOnly={viewMOMMode}
              />
            </div>

            <div className="flex justify-end gap-[0.8vw] mt-[1.2vw]">
              <button
                onClick={() => {
                  if (!viewMOMMode) {
                    setMomData(emptyMomData);
                  }
                  setShowMOMModal(false);
                  setViewMOMMode(false);
                }}
                className="px-[1vw] py-[0.4vw] rounded-full bg-gray-200 text-gray-700 hover:bg-gray-300 cursor-pointer text-[0.74vw]"
              >
                {viewMOMMode ? "Close" : "Cancel"}
              </button>
              {!viewMOMMode  && (
                <button
                  onClick={handleSaveMOM}
                  className="px-[1vw] py-[0.4vw] rounded-full bg-purple-600 text-white hover:bg-purple-700 cursor-pointer text-[0.74vw]"
                >
                  Save
                </button>
              )}
            </div>
          </div>
        </div>
      )}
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
      className={`border border-gray-700 px-[0.8vw] py-[0.4vw] rounded-2xl text-[0.74vw] transition-all resize-none ${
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
          className={`border border-gray-700 px-[0.8vw] py-[0.35vw] rounded-full text-[0.74vw] transition-all ${
            readOnly
              ? "cursor-not-allowed"
              : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          }`}
        />
      )}
    </div>
  );
};

const DateField = ({ label, value = "", onChange, disabled = false }) => {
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
      <input
        type="date"
        value={value}
        onChange={(e) => onChange && onChange(e.target.value)}
        disabled={disabled}
        min={new Date().toISOString().split('T')[0]}
        className={`border border-gray-700 px-[0.8vw] py-[0.35vw] rounded-full text-[0.74vw] ${
          disabled
            ? "cursor-not-allowed"
            : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
        }`}
      />
    </div>
  );
};

const SelectField = ({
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
        className={`border border-gray-700 px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw] cursor-pointer ${
          disabled
            ? "cursor-not-allowed"
            : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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

const SelectField1 = ({
  label,
  options,
  value = "",
  defaultValue,
  onChange,
  disabled,
}) => (
  <div className="flex flex-col">
    <label className="text-[0.85vw] text-black-900 mb-[0.3vw]">{label}</label>
    <select
      className="border border-gray-700 px-[0.8vw] py-[0.5vw] rounded-full text-[0.74vw]"
      value={value}
      onChange={(e) => onChange && onChange(e)}
      disabled={disabled}
    >
      <option value="" disabled>
        {defaultValue}
      </option>
      {options.map((opt, i) => (
        <option key={i} value={i}>
          {opt}
        </option>
      ))}
    </select>
  </div>
);

const FilePreview = ({ file, onRemove, index }) => {
  const fileUrl = URL.createObjectURL(file);
  const ext = file.name.split(".").pop().toLowerCase();

  const getFileIcon = () => {
    if (["png", "jpg", "jpeg"].includes(ext)) {
      return (
        <img
          src={fileUrl}
          alt="Preview"
          className="max-h-7 w-auto object-contain rounded"
        />
      );
    } else if (ext === "pdf") {
      return (
        <img
          src="/ActivityPopupLogos/pdf.webp"
          alt="PDF File"
          className="max-h-7 w-auto"
        />
      );
    } else if (["doc", "docx"].includes(ext)) {
      return (
        <img
          src="/ActivityPopupLogos/docs.webp"
          alt="Word File"
          className="max-h-7 w-auto"
        />
      );
    } else {
      return (
        <img
          src="/ActivityPopupLogos/file.webp"
          alt="File"
          className="max-h-7 w-auto"
        />
      );
    }
  };

  return (
    <div className="flex items-center border border-gray-300 rounded-lg p-[0.3vw] mb-[0.5vw] bg-gray-50">
      <div className="flex-1 text-[0.8vw] text-gray-700 truncate">
        {file.name}
      </div>
      <div className="flex items-center space-x-2">
        {getFileIcon()}
        <button
          onClick={() => onRemove(index)}
          className="bg-red-500 text-white text-[0.75vw] px-[0.4vw] py-[0.1vw] rounded hover:bg-red-600 cursor-pointer transition-all duration-200"
        >
          ✕
        </button>
      </div>
    </div>
  );
};