import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { VideoModal } from "./VideoModal"; 

export default function Sidebar() {
  const [role, setRole] = useState("");
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [currentVideo, setCurrentVideo] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const location = useLocation();

  function linkClasses(path, isLayout = false) {
    const { pathname } = useLocation();
    const isActive = isLayout ? pathname.startsWith(path) : pathname === path;

    return `flex items-center px-4 py-3 rounded-md transition duration-200 gap-3 
          ${
            isActive
              ? "bg-blue-600 text-white font-semibold"
              : "text-gray-700 hover:bg-gray-100"
          }`;
  }

  useEffect(() => {
    const storedUser =
      localStorage.getItem("user") || sessionStorage.getItem("user");
    if (storedUser) {
      const user = JSON.parse(storedUser);
      setRole(user.role);
    }
  }, []);

  const helpPath = {
    "/analytics": "/HelpVideos/Analytics.mp4",
    "/projects": "/HelpVideos/Project.mp4",
    "/calendar": "/HelpVideos/Calendar.mp4",
    "/color-codes": "/HelpVideos/ColorCode.mp4",
    "/taskCalendar": "/HelpVideos/TaskCalendar.mp4",
    "/unscheduledTask": "/HelpVideos/UnscheduledTask.mp4",
    "/dashboard": "/HelpVideos/Dashboard.mp4",
    "/activity": "/HelpVideos/Activity.mp4",
  };

  const getPageTitle = (pathname) => {
    const titles = {
      "/analytics": "Analytics",
      "/projects": "Projects",
      "/calendar": "Calendar",
      "/color-codes": "Color Codes",
      "/taskCalendar": "Task Calendar",
      "/unscheduledTask": "Unscheduled Tasks",
      "/dashboard": "Dashboard",
      "/activity": "Activity",
    };

    if (pathname.startsWith("/projects")) {
      return "Projects";
    }

    return titles[pathname] || "Help";
  };

  const handleHelpClick = () => {
    let videoPath = "";

    // Check if on projects or sub-routes
    if (location.pathname.startsWith("/projects")) {
      videoPath = helpPath["/projects"];
    } else {
      videoPath = helpPath[location.pathname];
    }

    if (videoPath) {
      setCurrentVideo(videoPath);
      setVideoTitle(getPageTitle(location.pathname));
      setShowVideoModal(true);
    } else {
      alert("No help video available for this page");
    }
  };

  const closeModal = () => {
    setShowVideoModal(false);
    setCurrentVideo("");
    setVideoTitle("");
  };

  return (
    <>
      <aside
        className="flex flex-col bg-white px-1.5 text-[1vw]"
        style={{ maxWidth: "16%", minWidth: "16%" }}
      >
        <div className="flex items-center justify-center h-[15%] mb-3">
          <img
            src="/Akira_logo.webp"
            alt="Project Management Logo"
            style={{ width: "auto", height: "55%" }}
          />
        </div>

        <nav className="flex-1 overflow-y-auto">
          <ul className="space-y-5">
            <li className="h-[10%] flex items-center">
              <Link
                to="/dashboard"
                className={`${linkClasses(
                  "/dashboard"
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/Dashboard.svg"
                  alt="Dashboard"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter:
                      location.pathname === "/dashboard"
                        ? "brightness(0) invert(1)"
                        : "none",
                  }}
                />
                <span className="font-bolder">Dashboard</span>
              </Link>
            </li>

            {role !== "Employee" && (
              <li className="h-[10%] flex items-center">
                <Link
                  to="/activity"
                  className={`${linkClasses(
                    "/activity"
                  )} flex items-center gap-[1.3vw] w-full`}
                >
                  <img
                    src="/SidePannelLogos/Activity.svg"
                    alt="Activity"
                    className="w-[1.4vw] h-[1.4vw]"
                    style={{
                      filter:
                        location.pathname === "/activity"
                          ? "brightness(0) invert(1)"
                          : "none",
                    }}
                  />
                  <span>Activity</span>
                </Link>
              </li>
            )}

            <li className="h-[10%] flex items-center">
              <Link
                to="/analytics"
                className={`${linkClasses(
                  "/analytics"
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/Analytics.svg"
                  alt="Analytics"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter:
                      location.pathname === "/analytics"
                        ? "brightness(0) invert(1)"
                        : "none",
                  }}
                />
                <span>Analytics</span>
              </Link>
            </li>

            <li className="h-[10%] flex items-center">
              <Link
                to="/projects"
                className={`${linkClasses(
                  "/projects",
                  true
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/Projects.svg"
                  alt="Projects"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter: location.pathname.startsWith("/projects")
                      ? "brightness(0) invert(1)"
                      : "none",
                  }}
                />
                <span>Projects</span>
              </Link>
            </li>

            <li className="h-[10%] flex items-center">
              <Link
                to="/calendar"
                className={`${linkClasses(
                  "/calendar"
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/Calendar.svg"
                  alt="Calendar"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter:
                      location.pathname === "/calendar"
                        ? "brightness(0) invert(1)"
                        : "none",
                  }}
                />
                <span>Calendar</span>
              </Link>
            </li>

            <li className="h-[10%] flex items-center">
              <Link
                to="/color-codes"
                className={`${linkClasses(
                  "/color-codes"
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/ColorCodes.svg"
                  alt="Color Codes"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter:
                      location.pathname === "/color-codes"
                        ? "brightness(0) invert(1)"
                        : "none",
                  }}
                />
                <span>Color Codes</span>
              </Link>
            </li>

            <li className="h-[10%] flex items-center">
              <Link
                to="/taskCalendar"
                className={`${linkClasses(
                  "/taskCalendar"
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/Calendar.svg"
                  alt="calendar"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter:
                      location.pathname === "/taskCalendar"
                        ? "brightness(0) invert(1)"
                        : "none",
                  }}
                />
                <span>Task Calendar</span>
              </Link>
            </li>

            <li className="h-[10%] flex items-center">
              <Link
                to="/unscheduledTask"
                className={`${linkClasses(
                  "/unscheduledTask"
                )} flex items-center gap-[1.3vw] w-full`}
              >
                <img
                  src="/SidePannelLogos/Calendar.svg"
                  alt="calendar"
                  className="w-[1.4vw] h-[1.4vw]"
                  style={{
                    filter:
                      location.pathname === "/unscheduledTask"
                        ? "brightness(0) invert(1)"
                        : "none",
                  }}
                />
                <span>Unscheduled Task's</span>
              </Link>
            </li>
          </ul>
        </nav>

        <div
          onClick={handleHelpClick}
          className="mb-[0.7vh] p-[0.7vw] bg-gray-200 text-gray-700 flex items-center justify-center gap-[0.7vw] font-semibold rounded-md text-[0.9vw] cursor-pointer hover:bg-gray-200 transition duration-200"
        >
          <img className="h-[1vw]" src="/help.png" alt="" />
          Help video
        </div>
      </aside>

      <VideoModal
        isOpen={showVideoModal}
        onClose={closeModal}
        videoSrc={currentVideo}
        title={videoTitle}
      />
    </>
  );
}