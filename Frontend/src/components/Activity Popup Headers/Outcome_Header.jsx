import { useState, useEffect } from "react";
export default function BudgetaryHeader({
  onCancel,
  clientId,
  currentStage,
  onStepChange,
}) {
  const [Intiate, setIntiate] = useState("DATE");
  const [onTrackDate, setonTrackDate] = useState("DATE");
  const [budgetary, setbudgetary] = useState("DATE");
  const [outcome, setoutcome] = useState("DATE");
  const [outcomeState, setoutcomeState] = useState(false);

  const [activeStep, setActiveStep] = useState(0);
  const [popupVisible, setPopupVisible] = useState(false);

  const handleOpenPopup = (step) => {
    if (step < currentStage) {
      // If we have an onStepChange prop, use it to handle the step transition
      if (onStepChange) {
        onStepChange(step);
      } else {
        // Fallback to the original behavior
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
          const intiate = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/InitiateInsert?clientId=${clientId}`
          );

          const onTrack = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_on_track?clientId=${clientId}`
          );

          const budgetary = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_Budgetary?clientId=${clientId}`
          );

          const outComes = await fetch(
            `${
              import.meta.env.VITE_API_BASE_URL
            }/client_Outcome?clientId=${clientId}`
          );

          const data1 = await intiate.json();

          const data2 = await onTrack.json();

          const data3 = await budgetary.json();

          const data4 = await outComes.json();

          const createdDate1 = data1.createdAt
            ? new Date(data1.createdAt)
            : new Date();

          const sorted = [...data2.OnTrack].sort(
            (a, b) =>
              new Date(b.createdAt || b.nextFollowupDate) -
              new Date(a.createdAt || a.nextFollowupDate)
          );

          const latestRecord = sorted[0];

          const createdDate2 = latestRecord?.createdAt
            ? new Date(latestRecord.createdAt)
            : new Date();

         const createdDate3 = data3.updatedAt || data3.createdAt 
            ? new Date(data3.updatedAt) || new Date(data3.createdAt)
            : new Date();

          const formatted1 = createdDate1
            .toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
            })
            .toUpperCase();

          const formatted2 = createdDate2
            .toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
            })
            .toUpperCase();

          const formatted3 = createdDate3
            .toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
            })
            .toUpperCase();

          setIntiate(formatted1);
          setonTrackDate(formatted2);
          setbudgetary(formatted3);


          if (data4.data && data4.data.length > 0) {
            const createdDate4 = new Date(data4.data[0].createdAt);
            const formatted4 = createdDate4
              .toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
              })
              .toUpperCase();
            setoutcome(formatted4);
            setoutcomeState(true);
          } else {
            const fallbackDate = new Date()
              .toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
              })
              .toUpperCase();
            setoutcome(fallbackDate);
          }

        } catch (err) {
          console.error("Error fetching client data:", err);
          const fallbackDate = new Date()
            .toLocaleDateString("en-US", {
              month: "short",
              day: "2-digit",
            })
            .toUpperCase();
          setIntiate(fallbackDate);
          setonTrackDate(fallbackDate);
          setbudgetary(fallbackDate);
        }
      } else {
        const currentDate = new Date();
        const formatted = currentDate
          .toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
          })
          .toUpperCase();

        setIntiate(formatted);
        setonTrackDate(formatted);
        setbudgetary(formatted);
      }
    };

    fetchData();
  }, [clientId]);

  if (popupVisible) {
    return (
      <AutoPopup
        show={popupVisible}
        onClose={handleClosePopup}
        step={activeStep}
        purpose={1}
        OpenId={clientId}
      />
    );
  }

  return (
    <div className="bg-[#e9effc] flex justify-center items-center w-[100%] h-[16%]  max-h-[16%] rounded-t-xl ">
      <div className="relative flex items-center justify-between flex-wrap gap-4 sm:gap-0 w-[70%]">
        <div className="absolute top-[42%] left-0 right-0 h-[14%] bg-white z-0 mx-[2vw] ">
          <div className="h-full bg-[#00c084] animate-[fillWidth_2s_linear_forwards]"></div>
          <style>{`
        @keyframes fillWidth {
          0% { width: 0%; }
          100% { width: 99.99%; }
        }
      `}</style>
        </div>

        {/* Step 1 - Active */}
        <div className="flex flex-col items-center z-10">
          <p className="text-[0.7vw] text-[#00c084] font-semibold  -mt-1">
            {" "}
            {Intiate}
          </p>
          <div
            className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#00c084] flex items-center justify-center mt-[0.6vw] cursor-pointer"
            onClick={() => handleOpenPopup(1)}
          >
            <img
              src="/ActivityPopupLogos/HeaderTick.svg"
              alt="Check"
              className="w-[1vw] h-[1vw]"
            />
          </div>
          <p className="text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">
            Initiate Project
          </p>
        </div>

        {/* Step 2 */}
        <div className="flex flex-col items-center z-10">
          <p className="text-[0.7vw] text-[#00c084] font-semibold  -mt-1">
            {" "}
            {onTrackDate}
          </p>
          <div
            className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#00c084] flex items-center justify-center mt-[0.6vw] cursor-pointer"
            onClick={() => handleOpenPopup(2)}
          >
            <img
              src="/ActivityPopupLogos/HeaderTick.svg"
              alt="Check"
              className="w-[1vw] h-[1vw]"
            />
          </div>
          <p className="text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">
            On Track
          </p>
        </div>

        {/* Step 3 */}
        <div className="flex flex-col items-center z-10">
          <p className="text-[0.7vw] text-[#00c084] font-semibold  -mt-1">
            {" "}
            {budgetary}
          </p>
          <div
            className="w-[1.6vw] h-[1.6vw] rounded-full bg-[#00c084] flex items-center justify-center mt-[0.6vw] cursor-pointer"
            onClick={() => handleOpenPopup(3)}
          >
            <img
              src="/ActivityPopupLogos/HeaderTick.svg"
              alt="Check"
              className="w-[1vw] h-[1vw]"
            />
          </div>
          <p className="text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">
            Budgetary Report
          </p>
        </div>
        {/* Step 4 */}
        <div
          className={`flex flex-col items-center z-10 ${
            outcomeState ? "" : "mt-[-1]"
          }  `}
        >
          <p className="text-[0.7vw] text-[#00c084] font-semibold  -mt-1">
            {" "}
            {outcome}
          </p>
          <div
            className={`w-[1.6vw] h-[1.6vw] rounded-full cursor-pointer ${
              outcomeState
                ? "bg-[#00c084] flex items-center justify-center "
                : " bg-[#e5e5e5] border-[8px] border-white"
            }   mt-[0.6vw]`}
            onClick={() => handleOpenPopup(4)}
          >
            {outcomeState ? (
              <img
                src="/ActivityPopupLogos/HeaderTick.svg"
                alt="Check"
                className="w-[1vw] h-[1vw]"
              />
            ) : null}
          </div>
          <p className="text-[0.7vw] font-semibold text-[#2a2a2a] mt-[0.6vw]">
            Outcome
          </p>
        </div>
      </div>
    </div>
  );
}
