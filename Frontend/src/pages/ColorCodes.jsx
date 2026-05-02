import React, { useState, useEffect } from "react";
import { Copy, Check } from "lucide-react";
import namer from "color-namer";

const ColorCodes = () => {
  const [copiedColor, setCopiedColor] = useState(null);

  const [projectCategories, setProjectCategories] = useState([]);

  const [loading, setLoading] = useState(false);

  const taskStatusColors = [
    { status: "Completed", colorName: "Green", colorCode: "#22c55e" },
    { status: "Delayed", colorName: "Yellow", colorCode: "#eab308" },
    { status: "Inprogress", colorName: "Blue", colorCode: "#6366f1" },
    { status: "Overdue", colorName: "Red", colorCode: "#ef4444" },
    { status: "Not started", colorName: "Gray", colorCode: "#d1d5db" },
    { status: "Stuck", colorName: "Orange", colorCode: "#f97316" },
  ];

  const calendarCodes = [
    { code: "Team Meeting", colorName: "Red", colorCode: "#FA8C16" },
    { code: "Special day", colorName: "Blue", colorCode: "#9254DE" },
    { code: "Holiday", colorName: "Dark Yellow", colorCode: "#22c55e" },
    { code: "Announcement", colorName: "Gray", colorCode: "#1890FF" },
    { code: "-", colorName: "-", colorCode: "" },
    { code: "-", colorName: "-", colorCode: "" },
  ];

  const priorityLevels = [
    { priority: "High", colorName: "Red", colorCode: "#ef4444" },
    { priority: "Medium", colorName: "Yellow", colorCode: "#facc15" },
    { priority: "Low", colorName: "Light Green", colorCode: "#86efac" },
  ];

  const getColorName = (hex) => namer(hex).ntc[0].name;

  const handleCopy = async (colorCode) => {
    try {
      await navigator.clipboard.writeText(colorCode);
      setCopiedColor(colorCode);
      setTimeout(() => setCopiedColor(null), 2000);
    } catch (err) {
      console.error("Failed to copy!", err);
    }
  };

  useEffect(() => {
    const fetchProjectCategories = async () => {
      try {
        setLoading(true);
        const result = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/projects`
        );
        const data = await result.json();
        setProjectCategories(data.data);
      } catch (err) {
        console.error("Error fetching project categories:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProjectCategories();
  }, []);

  const ColorBox = ({ colorCode, className = "w-[52vw] h-[2vw]" }) => {
    const [isHovered, setIsHovered] = useState(false);
    const isCopied = copiedColor === colorCode;

    return (
      <div
        className={`${className} m-auto rounded-full relative cursor-pointer group`}
        style={{ backgroundColor: colorCode }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {( isHovered || isCopied ) && (
          <div className="absolute inset-0 rounded-full flex items-center justify-center ">
            <div
              className="bg-white rounded px-[0.4vw] py-[0.2vw] flex items-center gap-2 text-[0.62vw] font-mono border"
              onClick={() => handleCopy(colorCode)}
            >
              <span>{colorCode}</span>
              <button className="text-gray-600 hover:text-gray-800 transition-colors ">
                {isCopied ? (
                  <Check size={"0.8vw"} className="text-green-600" />
                ) : (
                  <Copy size={"0.8vw"} />
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className=" font-sans bg-gray-100  text-black custom-scrollbar relative overflow-hidden pb-[1.5vw]"
      style={{
        overflowY: "auto",
        maxHeight: "90%",
        width: "100%",
        maxWidth: "100%",
      }}
    >
      <div className="grid grid-cols-2 gap-6 text-black">
        <div className="col-span-2 bg-white rounded-lg border border-gray-300  ">
          <h3 className="text-center text-[0.95vw] font-medium bg-[#EBF0FC] rounded-t-lg py-[0.4vw] text-black">
            Projects & their assigned colors
          </h3>
          <div className="grid grid-cols-3 items-center text-[0.9vw] font-medium border-b border-gray-300 p-[0.4vw] text-black">
            <span className="pl-[0.5vw]">Project name</span>
            <span className="pl-[22%]">Color name</span>
            <span className="text-center">Colors</span>
          </div>

          {loading ? (
            <div className="flex gap-[1vw] items-center">
            <div className="animate-spin rounded-full h-[1.4vw] w-[1.4vw] border-b-2 border-blue-600 mx-auto"></div>
            <div className="text-center p-4">Loading...</div>
            </div>
          ) : (
            <div className="text-[0.85vw] text-black max-h-[40vh] overflow-y-auto">
              {projectCategories.map((project, index) => (
                <div
                  key={index}
                  className={` ${
                    projectCategories.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } grid grid-cols-3 items-center `}
                >
                  <span className="p-[0.4vw] pl-[0.8vw]">
                    {project.projectName}
                  </span>
                  <span className="p-[0.4vw] pl-[22%]">
                    {getColorName(project.colorCode.code)}
                  </span>
                  <span className="p-[0.4vw] text-center">
                    <ColorBox
                      colorCode={project.colorCode.code}
                      className="w-[4vw] h-[1.4vw]"
                    />
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg border border-gray-300">
          <h3 className="text-center text-[0.95vw] font-medium bg-[#EBF0FC] rounded-t-lg py-[0.4vw] text-black">
            Task & Analytics status colors
          </h3>
          <div className="grid grid-cols-3 text-[0.9vw] font-medium border-b border-gray-300 p-[0.4vw] text-black">
            <span className="pl-[0.5vw]">Status</span>
            <span className="pl-[22%]">Color name</span>
            <span className="text-center">Colors</span>
          </div>
          <div className="grid grid-cols-3 text-[0.85vw] text-black">
            {taskStatusColors.map((task, index) => (
              <React.Fragment key={index}>
                <span
                  className={`${
                    taskStatusColors.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } p-[0.4vw]  pl-[0.8vw]`}
                >
                  {task.status}
                </span>
                <span
                  className={` ${
                    taskStatusColors.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } p-[0.4vw] pl-[22%] `}
                >
                  {getColorName(task.colorCode)}
                </span>
                <span
                  className={`${
                    taskStatusColors.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } p-[0.4vw]`}
                >
                  <ColorBox
                    colorCode={task.colorCode}
                    className="w-[4vw] h-[1.4vw]"
                  />
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-300">
          <h3 className="text-center text-[0.95vw] font-medium bg-[#EBF0FC] rounded-t-lg py-[0.4vw] text-black">
            Calendar Codes
          </h3>
          <div className="grid grid-cols-3 text-[0.9vw] font-medium border-b border-gray-300 p-[0.4vw] text-black">
            <span className=" pl-[0.5vw]">Code</span>
            <span className="pl-[22%] ">Color name</span>
            <span className=" text-center">Colors</span>
          </div>
          <div className="grid grid-cols-3 text-[0.85vw] text-black">
            {calendarCodes.map((calendar, index) => (
              <React.Fragment key={index}>
                <span
                  className={`p-[0.4vw] ${
                    calendarCodes.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } pl-[0.8vw]`}
                >
                  {calendar.code}
                </span>
                <span
                  className={`p-[0.4vw] ${
                    calendarCodes.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } pl-[22%]`}
                >
                  {calendar.colorCode ? getColorName(calendar.colorCode) : ""}
                </span>
                <span
                  className={`p-[0.4vw] ${
                    calendarCodes.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } text-center`}
                >
                  <ColorBox
                    colorCode={calendar.colorCode}
                    className="w-[4vw] h-[1.4vw]"
                  />
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="col-span-2 bg-white rounded-lg border border-gray-300 ">
          <h3 className="text-center text-[0.95vw] font-medium bg-[#EBF0FC] rounded-t-lg  py-[0.4vw] text-black">
            Priority Levels
          </h3>
          <div className="grid grid-cols-3 text-[0.9vw] font-medium p-2 border-b border-gray-300 p-[0.4vw] text-black">
            <span className=" pl-[0.5vw]">Priority status</span>
            <span className=" pl-[22%]">Color name</span>
            <span className=" text-center">Colors</span>
          </div>
          <div className="grid grid-cols-3 text-[0.85vw] text-black">
            {priorityLevels.map((priority, index) => (
              <React.Fragment key={index}>
                <span
                  className={`p-[0.4vw] ${
                    priorityLevels.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } pl-[0.8vw]`}
                >
                  {priority.priority}
                </span>
                <span
                  className={`p-[0.4vw] ${
                    priorityLevels.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  } pl-[22%]`}
                >
                  {getColorName(priority.colorCode)}
                </span>
                <span
                  className={`p-[0.4vw] ${
                    priorityLevels.length - 1 !== index
                      ? "border-b border-gray-300  "
                      : ""
                  }`}
                >
                  <ColorBox
                    colorCode={priority.colorCode}
                    className="w-[4vw] h-[1.4vw]"
                  />
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ColorCodes;
