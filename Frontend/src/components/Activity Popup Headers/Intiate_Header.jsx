import { useState, useEffect } from "react";

export default function StepperHeader({ onCancel, clientId, currentStage, onStepChange }) {
  const [formattedDate, setFormattedDate] = useState("DATE");

  const [activeStep, setActiveStep] = useState(0);
  const [popupVisible, setPopupVisible] = useState(false);

  const handleOpenPopup = (step) => {
    if (step <= currentStage) {
      if (onStepChange) {
        onStepChange(step);
      } else {
        setActiveStep(step);
        setPopupVisible(true);
        onCancel();
      }
    }
  };

  const handleClosePopup = () => {
    setPopupVisible(false);
  };

  useEffect(() => {
    const fetchData = async () => {
      if (clientId) {
        try {
          const res = await fetch(
            `${import.meta.env.VITE_API_BASE_URL}/InitiateInsert?clientId=${clientId}`
          );
          const data = await res.json();

          const createdDate = data.createdAt ? new Date(data.createdAt) : new Date();

          const formatted = createdDate.toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
          }).toUpperCase();

          setFormattedDate(formatted);
        } catch (err) {
          console.error("Error fetching client data:", err);
          const fallbackDate = new Date().toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
          }).toUpperCase();
          setFormattedDate(fallbackDate);
        }
      } else {
        const currentDate = new Date();
        const formatted = currentDate.toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
        }).toUpperCase();

        setFormattedDate(formatted);
      }
    };

    fetchData();
  }, [clientId]);

  if (popupVisible) {
    return <AutoPopup show={popupVisible} onClose={handleClosePopup} step={activeStep} purpose={1} OpenId={clientId} />;
  }
  return (
    <div
      className="bg-[#e9effc] flex justify-center items-center w-[100%] h-[16%] max-h-[16%] rounded-t-xl ">
      <div className="relative flex items-center justify-between flex-wrap gap-4 sm:gap-0 w-[70%]">
        <div className="absolute top-[42%] left-0 right-0 h-[14%] bg-white z-0 mx-[2vw]"></div>

        {/* Step 1 - Active */}
        <div className="flex flex-col items-center z-10">
          <p className=" text-[0.7vw] text-[#00c084] font-semibold -mt-1">
            {formattedDate}
          </p>
          <div className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#00c084] flex items-center justify-center mt-[0.5vw] cursor-pointer "
            onClick={() => handleOpenPopup(1)}>
            <img src="/ActivityPopupLogos/HeaderTick.svg" alt="Check" className="w-[1vw] h-[1vw]" />
          </div>
          <p className=" text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">
            Initiate Project
          </p>
        </div>

        {/* Step 2 */}
        <div className="flex flex-col items-center z-10 mt-2">
          <div className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#e5e5e5] border-[8px] border-white mt-[1.1vw] cursor-pointer"
            onClick={() => handleOpenPopup(2)}></div>
          <p className=" text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">On Track</p>
        </div>

        {/* Step 3 */}
        <div className="flex flex-col items-center z-10 mt-2">
          <div className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#e5e5e5] border-[8px] border-white mt-[1.1vw] cursor-pointer"
            onClick={() => handleOpenPopup(3)}></div>
          <p className=" text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">
            Budgetary Report
          </p>
        </div>

        {/* Step 4 */}
        <div className="flex flex-col items-center z-10 mt-2">
          <div className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#e5e5e5] border-[8px] border-white mt-[1.1vw] cursor-pointer"
            onClick={() => handleOpenPopup(4)}></div>
          <p className=" text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">Outcome</p>
        </div>
      </div>
    </div>
  );
}
