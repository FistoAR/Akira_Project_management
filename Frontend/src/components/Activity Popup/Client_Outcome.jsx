import { useState, useEffect, useRef } from "react";
import UploadBox from "../UploadDialogBox";
import { Trash2 } from "lucide-react";
import { useNotification } from "../NotificationContext";
import PreviewModal from "../Project/PreviewModal";

export default function ProjectClosure({ onCancel, OpenId, MasterEdit }) {
  const { notify } = useNotification();

  const [employeeID, setEmployeeID] = useState(null);

  const [loading, setLoading] = useState(false);

  const [isViewMode, setViewMode] = useState(false);

  const [DeletedFiles, setDeletedFiles] = useState([]);

  const [ProjectStatus, setProjectStatus] = useState("On Boarded");

  const [previewFile, setPreviewFile] = useState(null);

  const [ProjectDetails, setProjectDetails] = useState({
    companyName: "",
    projectName: "",
    projectDescription: "",
  });

  const [uploadedfile, setuploadedfile] = useState({
    clientId: OpenId || "",
    employeeID: employeeID,
    files: [],
  });

  const [uploadedfileTable, setuploadedfileTable] = useState({
    files: [],
  });

  const [outcomeData, setOutcomeData] = useState({
    clientId: OpenId || "",
    employeeID: employeeID,
    onBoarded: {
      startDate: "",
      reviewDate: "",
      expectedCompletionDate: "",
    },
    pending: {
      date: "",
      remarks: "",
    },
    canceled: {
      date: "",
      remarks: "",
    },
  });

  const handleUpload = (files) => {
    const fileArray = Array.isArray(files) ? files : [files];
    setuploadedfile((prev) => ({
      ...prev,
      files: [...prev.files, ...fileArray],
    }));
  };

  const removeUpload = (index) => {
    setuploadedfile((prev) => ({
      ...prev,
      files: prev.files.filter((_, i) => i !== index),
    }));
  };

  const handleProjectStatusChange = (e) => {
    const newStatus = e.target.value;
    setProjectStatus(newStatus);

    setOutcomeData((prev) => ({
      ...prev,
      projectStatus: newStatus,
    }));
  };

  const UpdateInput = (section, field, value) => {
    setOutcomeData((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const handleDeletedFiles = (file) => {
    setDeletedFiles((prev) => [...prev, file]);

    setuploadedfileTable((prev) => ({
      ...prev,
      files: prev.files.filter((f) => f.path !== file.path),
    }));
  };

  const handledownload = async (fileObj) => {
    try {
      const filePath = typeof fileObj === "string" ? fileObj : fileObj.path;
      const fileName =
        typeof fileObj === "string"
          ? filePath.split("/").pop()
          : fileObj.originalName || fileObj.filename;

      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}${filePath}`
      );
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;

      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed:", err);
      notify({
        title: "Error",
        message: "Failed to download file",
      });
    }
  };

  const UploadedFilesTable = ({ files, setPreviewFile }) => {
    if (!files || files.length === 0) {
      return (
        <div className="mt-6">
          <h3 className="text-[1vw] font-semibold text-black mb-4 inline-flex items-center gap-1">
            <img
              src="/ActivityPopupLogos/DocumentUpload.svg"
              alt="icon"
              className="w-5 h-5"
            />
            Uploaded Files
          </h3>
          <p className="text-gray-500">No files uploaded yet.</p>
        </div>
      );
    }

    return (
      <div className="mt-6">
        <h3 className="text-[1vw] font-semibold text-black mb-4 inline-flex items-center gap-1">
          <img
            src="/ActivityPopupLogos/DocumentUpload.svg"
            alt="icon"
            className="w-5 h-5"
          />
          Uploaded Files
        </h3>

        <div className="overflow-x-auto">
          <table className="w-[70%] border border-gray-300 text-[0.85vw]">
            <thead>
              <tr className="bg-blue-100">
                <th className="border border-gray-300 px-[0.8vw] py-[0.4vw] text-center text-black-900">
                  S.No
                </th>
                <th className="border border-gray-300 px-[0.8vw] py-[0.4vw] text-left text-black-900">
                  Uploaded File
                </th>
                <th className="border border-gray-300 px-[0.8vw] py-[0.4vw] text-center text-black-900">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {files.map((file, index) => {
                const fileName =
                  typeof file === "string"
                    ? file.split("/").pop()
                    : file.originalName || file.filename || `File ${index + 1}`;

                return (
                  <tr
                    key={index}
                    className={index % 2 === 0 ? "bg-gray-50" : "bg-white"}
                  >
                    <td className="border border-gray-300 px-[0.8vw] py-[0.4vw] text-center">
                      {index + 1}
                    </td>
                    <td className="border border-gray-300 px-[0.8vw] py-[0.4vw] text-gray-700">
                      <span className=" block " title={fileName}>
                        {fileName}
                      </span>
                    </td>

                    <td className="border border-gray-300 px-[0.8vw] py-[0.4vw] text-center flex gap-[1vw] justify-center">
                      <button
                        onClick={() => handledownload(file)}
                        className="cursor-pointer hover:scale-110 transition-transform"
                      >
                        <img
                          src="/ActivityPopupLogos/Download.webp"
                          alt="download"
                          className="max-h-[1.5vw] w-auto"
                        />
                      </button>

                      {MasterEdit && (
                        <button
                          className="cursor-pointer hover:scale-110 transition-transform"
                          onClick={() => handleDeletedFiles(file)}
                        >
                          <Trash2 className="w-[1vw] h-[1vw] cursor-pointer text-red-700" />
                        </button>
                      )}
                      <button
                        onClick={() =>
                          setPreviewFile({
                            filepath: file.path.replace(/^\//, ""),
                            filename: file.filename,
                          })
                        }
                        className="hover:bg-gray-100 rounded-full transition-colors cursor-pointer hover:scale-110"
                        title="Preview"
                      >
                        <EyeIcon />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  useEffect(() => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (storedUser) {
      const user = JSON.parse(storedUser);
      setEmployeeID(user.id);
      setuploadedfile((prev) => ({
        ...prev,
        employeeId: user.id,
      }));
      setOutcomeData((prev) => ({
        ...prev,
        employeeId: user.id,
      }));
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
            projectDescription: ProjectData.projectDescription || "",
          });

          const outcomeResponse = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_Outcome?clientId=${OpenId}`
          );

          if (outcomeResponse.ok) {
            const outcome = await outcomeResponse.json();
            if (outcome && outcome.data.length > 0) {
              const latestOutcome = outcome.data[0];
              setOutcomeData({
                clientId: latestOutcome.clientId || OpenId,
                employeeID: latestOutcome.employeeID || employeeID,
                onBoarded: latestOutcome.onBoarded || {
                  startDate: "",
                  reviewDate: "",
                  expectedCompletionDate: "",
                },
                pending: latestOutcome.pending || {
                  date: "",
                  remarks: "",
                },
                canceled: latestOutcome.canceled || {
                  date: "",
                  remarks: "",
                },
              });

              setuploadedfileTable({
                files: latestOutcome.uploadedFiles || [],
              });

              setProjectStatus(latestOutcome.projectStatus || "On Boarded");

              setViewMode(true);
            }
          } else {
            notify({
              title: "Error",
              message: "Failed to fetch outcome data",
            });
          }
        } catch (error) {
          notify({
            title: "Error",
            message: "Failed to load project data.",
          });
        } finally {
          setLoading(false);
        }
      };

      loadProgressData();
    }
  }, [OpenId]);

  const validateForm = () => {
    if (ProjectStatus === "On Boarded") {
      const { startDate, reviewDate, expectedCompletionDate } =
        outcomeData.onBoarded;

      if (!startDate) {
        notify({
          title: "Warning",
          message: "Start Date is required for On Boarded status.",
        });
        return false;
      }

      if (!expectedCompletionDate) {
        notify({
          title: "Warning",
          message:
            "Expected Completion Date is required for On Boarded status.",
        });
        return false;
      }
    }

    if (ProjectStatus === "Pending") {
      const { date, remarks } = outcomeData.pending;

      if (!date) {
        notify({
          title: "Warning",
          message: "Date is required for Pending status.",
        });
        return false;
      }

      if (!remarks || remarks.trim() === "") {
        notify({
          title: "Warning",
          message: "Remarks are required for Pending status.",
        });
        return false;
      }
    }

    if (ProjectStatus === "Canceled") {
      const { date, remarks } = outcomeData.canceled;

      if (!date) {
        notify({
          title: "Warning",
          message: "Date is required for Canceled status.",
        });
        return false;
      }

      if (!remarks || remarks.trim() === "") {
        notify({
          title: "Warning",
          message: "Remarks are required for Canceled status.",
        });
        return false;
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    const dataToSave = {
      clientId: OpenId,
      employeeID: employeeID,
      projectStatus: ProjectStatus,
      onBoarded: ProjectStatus === "On Boarded" ? outcomeData.onBoarded : null,
      pending: ProjectStatus === "Pending" ? outcomeData.pending : null,
      canceled: ProjectStatus === "Canceled" ? outcomeData.canceled : null,
      uploadedFiles: uploadedfile.files || [],
    };

    try {
      setLoading(true);

      let response;

      if (uploadedfile.files && uploadedfile.files.length > 0) {
        const formData = new FormData();
        formData.append("projectData", JSON.stringify(dataToSave));

        uploadedfile.files.forEach((file, index) => {
          formData.append("projectFiles", file);
        });

        response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Outcome`,
          {
            method: "POST",
            body: formData,
          }
        );
      } else {
        response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Outcome`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(dataToSave),
          }
        );
      }

      if (response.ok) {
        const result = await response.json();
        notify({
          title: "Success",
          message: result.message || "Data saved successfully!",
        });

        onCancel();
      } else {
        const errorData = await response.json();

        notify({
          title: "Error",
          message:
            errorData.message || errorData.error || "Failed to save data.",
        });
      }
    } catch (error) {
      notify({
        title: "Error",
        message: error.message || "An error occurred while saving data.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!validateForm()) {
      return;
    }

    const updateData = {
      clientId: OpenId,
      employeeID: employeeID,
      projectStatus: ProjectStatus,
      onBoarded: ProjectStatus === "On Boarded" ? outcomeData.onBoarded : null,
      pending: ProjectStatus === "Pending" ? outcomeData.pending : null,
      canceled: ProjectStatus === "Canceled" ? outcomeData.canceled : null,
      filesToDelete: DeletedFiles,
    };

    try {
      setLoading(true);

      let response;

      if (uploadedfile.files && uploadedfile.files.length > 0) {
        const formData = new FormData();
        formData.append("updateData", JSON.stringify(updateData));

        uploadedfile.files.forEach((file) => {
          formData.append("projectFiles", file);
        });

        response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Outcome`,
          {
            method: "PUT",
            body: formData,
          }
        );
      } else {
        response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/client_Outcome`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(updateData),
          }
        );
      }

      if (response.ok) {
        const result = await response.json();

        setDeletedFiles([]);

        setuploadedfile((prev) => ({
          ...prev,
          files: [],
        }));

        notify({
          title: "Success",
          message: result.message || "Data updated successfully!",
        });

        onCancel();
      } else {
        const errorData = await response.json();
        notify({
          title: "Error",
          message:
            errorData.message || errorData.error || "Failed to update data.",
        });
      }
    } catch (error) {
      notify({
        title: "Error",
        message: error.message || "An error occurred while updating data.",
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
    <div className="bg-white w-full max-w-9xl shadow-xl flex flex-col h-[84%] max-h-[84%]  text-black">
      <div className="flex-1 p-[1.2vw] h-[85%] max-h-[85%] overflow-auto  ">
        <div>
          <h3 className="text-[1vw] font-semibold text-black inline-flex items-center gap-1">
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

            <div className=" md:col-span-2">
              <Field
                label="Project Description"
                placeholder=""
                value={ProjectDetails.projectDescription}
                readOnly={true}
                multiline={true}
              />
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-[1vw] font-semibold text-black mb-2 inline-flex items-center gap-1">
            <img
              src="/ActivityPopupLogos/ProjectClosure.svg"
              alt="icon"
              className="w-[1.2vw] h-[1.2vw]"
            />
            Project Status
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 ">
            <SelectField
              label="Final Status"
              options={["On Boarded", "Pending", "Canceled"]}
              defaultValue="Select status "
              value={ProjectStatus}
              disabled={isViewMode && !MasterEdit}
              onChange={handleProjectStatusChange}
            />
            {ProjectStatus === "On Boarded" && (
              <>
                <DateField
                  label="Start Date *"
                  value={outcomeData.onBoarded.startDate}
                  onChange={(value) =>
                    UpdateInput("onBoarded", "startDate", value)
                  }
                  disabled={isViewMode && !MasterEdit}
                />
                <DateField
                  label="Review Date"
                  value={outcomeData.onBoarded.reviewDate}
                  onChange={(value) =>
                    UpdateInput("onBoarded", "reviewDate", value)
                  }
                  disabled={isViewMode && !MasterEdit}
                />
                <DateField
                  label="Expected Completion Date *"
                  value={outcomeData.onBoarded.expectedCompletionDate}
                  onChange={(value) =>
                    UpdateInput("onBoarded", "expectedCompletionDate", value)
                  }
                  disabled={!outcomeData.onBoarded.startDate || (isViewMode && !MasterEdit)}
                  minDate={outcomeData.onBoarded.startDate}
                />
              </>
            )}

            {ProjectStatus === "Pending" && (
              <>
                <DateField
                  label="Date *"
                  value={outcomeData.pending.date}
                  onChange={(value) => UpdateInput("pending", "date", value)}
                  disabled={isViewMode && !MasterEdit}
                />
                <Field
                  label="Remarks *"
                  placeholder="Reason for pending"
                  value={outcomeData.pending.remarks}
                  multiline={true}
                  onChange={(value) => UpdateInput("pending", "remarks", value)}
                  readOnly={isViewMode && !MasterEdit}
                />
              </>
            )}

            {ProjectStatus === "Canceled" && (
              <>
                <DateField
                  label="Date *"
                  value={outcomeData.canceled.date}
                  onChange={(value) => UpdateInput("canceled", "date", value)}
                  disabled={isViewMode && !MasterEdit}
                />
                <Field
                  label="Remarks *"
                  placeholder="Reason for cancellation"
                  value={outcomeData.canceled.remarks}
                  multiline={true}
                  onChange={(value) =>
                    UpdateInput("canceled", "remarks", value)
                  }
                  readOnly={isViewMode && !MasterEdit}
                />
              </>
            )}
          </div>
        </div>

        {ProjectStatus === "On Boarded" && (
          <div className="mt-6">
            {!isViewMode ||
              (MasterEdit && (
                <h3 className="text-[1vw] font-semibold text-black mb-2 inline-flex items-center gap-1">
                  <img
                    src="/ActivityPopupLogos/DocumentUpload.svg"
                    alt="icon"
                    className="w-[1.2vw] h-[1.2vw]"
                  />
                  Upload Project Files
                </h3>
              ))}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mt-4">
              <div className="space-y-4">
                {(!isViewMode || MasterEdit) && (
                  <div className="flex flex-col">
                    <label className="text-[0.85vw] text-black-900 mb-1">
                      Upload Project Files
                    </label>
                    <label
                      className={`border border-gray-700 rounded-full text-gray-400 flex justify-between items-center cursor-pointer`}
                    >
                      <UploadBox
                        allowedTypes={[
                          ".doc",
                          ".docx",
                          ".webp",
                          ".jpg",
                          ".jpeg",
                          ".pdf",
                        ]}
                        maxSizeMB={10}
                        placeholder="Upload files"
                        onFileSelect={(file) => handleUpload(file)}
                      />
                    </label>
                  </div>
                )}

                {((!isViewMode && uploadedfile.files.length > 0) ||
                  (MasterEdit && uploadedfile.files.length > 0)) && (
                  <div className="border border-gray-300 rounded-lg p-3">
                    <div className="text-sm font-medium text-gray-700 mb-2">
                      Uploaded Files ({uploadedfile.files.length})
                    </div>
                    <div className="max-h-[5.5vw] overflow-y-auto space-y-1">
                      {uploadedfile.files.map((file, index) => (
                        <FilePreview
                          key={index}
                          file={file}
                          onRemove={removeUpload}
                          index={index}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isViewMode && (
          <UploadedFilesTable
            files={uploadedfileTable.files}
            setPreviewFile={setPreviewFile}
          />
        )}
      </div>

      <div className="flex flex-wrap justify-end h-[15%] items-center gap-3  p-[1.2vw]">
        <button
          className="px-[1vw] py-[0.33vw] rounded-full text-[0.74vw] min-w-[5vw] text-gray-600 bg-gray-200 hover:bg-gray-300 cursor-pointer transition-colors"
          onClick={onCancel}
        >
          Cancel
        </button>

        {!isViewMode && !MasterEdit && (
          <button
            className="px-[1vw] py-[0.33vw] rounded-full text-[0.74vw] min-w-[5vw] bg-[#0066ff] text-white hover:bg-blue-700 cursor-pointer transition-colors"
            onClick={() => {
              handleSave();
            }}
          >
            Save
          </button>
        )}

        {MasterEdit && (
          <button
            className="px-[1vw] py-[0.33vw] rounded-full text-[0.74vw] bg-[#e8c917] text-white hover:bg-yellow-700 cursor-pointer transition-colors"
            onClick={() => {
              handleUpdate();
            }}
          >
            Update
          </button>
        )}
      </div>

      {previewFile && (
        <PreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      )}
    </div>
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
      className={`border border-gray-700 px-[0.8vw] py-[0.4vw] rounded-2xl
        text-[0.74vw] transition-all resize-none ${
          readOnly
            ? " cursor-not-allowed disabled"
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
               ? " pointer-events-none "
               : "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
           }`}
        />
      )}
    </div>
  );
};

const SelectField = ({
  label,
  options,
  value = "",
  defaultValue,
  onChange,
  disabled,
}) => (
  <div className="flex flex-col mt-[0.4vw]">
    <label className="text-[0.85vw] text-black-900 mb-1">{label}</label>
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
        <option key={i} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  </div>
);

const DateField = ({ label, value = "", onChange, disabled = false, minDate = null }) => {
  const isRequired = label.trim().endsWith("*");
  const labelText = isRequired ? label.trim().slice(0, -1) : label;
  
  // Determine the min value: use minDate if provided, otherwise use today's date
  const getMinDate = () => {
    if (minDate) {
      return minDate;
    }
    return new Date().toISOString().split("T")[0];
  };
  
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
      <input
        type="date"
        value={value}
        onChange={(e) => onChange && onChange(e.target.value)}
        disabled={disabled}
        min={getMinDate()}
        className={`border border-gray-700 px-[0.8vw] py-[0.45vw] rounded-full text-[0.74vw]  ${
          disabled
            ? "pointer-events-none "
            : " focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
        }`}
      />
    </div>
  );
};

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
    <div className="flex items-center border border-gray-300 rounded-lg p-2 mb-2 bg-gray-50">
      <div className="flex-1 text-[0.8vw] text-gray-700 truncate">
        {file.name}
      </div>
      <div className="flex items-center space-x-2">
        {getFileIcon()}
        <button
          onClick={() => onRemove(index)}
          className="bg-red-500 text-white text-xs px-2 py-1 rounded hover:bg-red-600 cursor-pointer transition-all duration-200"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

const EyeIcon = () => (
  <svg
    className="w-[1vw] h-[1vw] text-gray-600 cursor-pointer"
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
