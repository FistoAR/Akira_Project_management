import { useLocation } from "react-router-dom";

export function usePageTitle() {
  const location = useLocation();

  const titles = {
    "/dashboard": "Dashboard",
    "/activity": "Activity",
    "/messages": "Messages",
    "/analytics": "Analytics",
    "/projects": "Projects",
    "/projects/newProject": "Projects",
    "/projects/projectOverview": "Projects",
    "/projects/dayTask": "Projects",
    "/projects/projectOverview/overview": "Projects",
    "/projects/projectOverview/resources": "Projects",
    "/projects/projectOverview/analytics": "Projects",
    "/calendar": "Calendar",
    "/color-codes": "Color Codes",
    "/taskCalendar" : "Task's Calendar",
    "/unscheduledTask" : "Add Unscheduled Task",
  };

  return titles[location.pathname] || "Dashboard";
}
