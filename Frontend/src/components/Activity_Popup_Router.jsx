import { useState } from "react";
import ClientInitiate from "./Activity Popup/Client_Intiate";
import ClientOnTrack from "./Activity Popup/Client_OnTrack";
import ClientBudgetary from "./Activity Popup/Client_Budgetary";
import ClientOutcome from "./Activity Popup/Client_Outcome";
import InitiaeHeader from "./Activity Popup Headers/Intiate_Header";
import OnTrackHeader from "./Activity Popup Headers/Ontrack_Header";
import BudgetaryHeader from "./Activity Popup Headers/BudgetaryHeader";
import OutcomeHeader from "./Activity Popup Headers/Outcome_Header";

export default function AutoPopup({ show, onClose, step, OpenId, edit }) {
  const [currentStep, setCurrentStep] = useState(step);
  
  if (!show) return null;

  const Edit = edit==1; 
  

  const handleStepChange = (newStep) => {
    setCurrentStep(newStep);
  };

  const steps = {
    1: { 
      header: <InitiaeHeader clientId={OpenId} currentStage={step} onCancel={onClose} onStepChange={handleStepChange}/>, 
      body: <ClientInitiate onCancel={onClose}  OpenId={OpenId} MasterEdit={Edit} currentStage={currentStep} uptoStage={step} /> 
    },
    2: { 
      header: <OnTrackHeader clientId={OpenId} currentStage={step} onCancel={onClose} onStepChange={handleStepChange}/>, 
      body: <ClientOnTrack onCancel={onClose} OpenId={OpenId} currentStage={currentStep} uptoStage={step} MasterEdit={Edit}/> 
    },
    3: { 
      header: <BudgetaryHeader clientId={OpenId} currentStage={step} onCancel={onClose} onStepChange={handleStepChange}/>, 
      body: <ClientBudgetary onCancel={onClose} OpenId={OpenId} currentStage={currentStep} uptoStage={step} MasterEdit={Edit}/> 
    },
    4: { 
      header: <OutcomeHeader clientId={OpenId} currentStage={step} onCancel={onClose} onStepChange={handleStepChange}/>, 
      body: <ClientOutcome onCancel={onClose} OpenId={OpenId} MasterEdit={Edit}/> 
    },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm py-6 px-2 ">
      <div className="rounded-xl w-[75%] h-[90%] shadow-xl flex flex-col items-center bg-[#e9effc] relative overflow-hidden">
        {steps[currentStep]?.header}
        {steps[currentStep]?.body}
      </div>
    </div>
  );
}