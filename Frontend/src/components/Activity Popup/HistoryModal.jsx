import { useState } from "react";

const TabButton = ({ label, isActive, onClick }) => (
  <button
    className={`px-4 py-2 text-sm font-medium transition-colors duration-200 ${
      isActive
        ? "border-b-2 border-blue-600 text-blue-600"
        : "text-gray-500 hover:text-gray-700"
    }`}
    onClick={onClick}
  >
    {label}
  </button>
);

const StatusBadge = ({ status }) => {
    const statusClasses = {
        Submitted: "bg-blue-100 text-blue-800",
        Accepted: "bg-green-100 text-green-800",
        Denied: "bg-red-100 text-red-800",
        "Revision Requested": "bg-yellow-100 text-yellow-800",
    };
    return <span className={`px-2 py-1 text-xs font-semibold rounded-full ${statusClasses[status] || 'bg-gray-100 text-gray-800'}`}>{status}</span>
}

const HistoryTable = ({ items, onDownload }) => {
    if(!items || items.length === 0){
        return <p className="text-gray-500 p-4">No history available.</p>
    }
    return (
        <table className="w-full text-left text-sm">
            <thead className="bg-gray-50">
                <tr>
                    <th className="p-3 font-medium">File Name / Entry</th>
                    <th className="p-3 font-medium">Date</th>
                    <th className="p-3 font-medium">Status</th>
                    <th className="p-3 font-medium text-center">Action</th>
                </tr>
            </thead>
            <tbody>
                {items.map(item => (
                     <tr key={item._id} className="border-b">
                        <td className="p-3">{item.originalFilename || `Cost Entry (${item.items.length} items)`}</td>
                        <td className="p-3">{new Date(item.createdAt).toLocaleString()}</td>
                        <td className="p-3"><StatusBadge status={item.status} /></td>
                        <td className="p-3 text-center">
                            <button onClick={() => onDownload(item.path, item.originalFilename)} className="hover:scale-110 transition-transform">
                                <img src="/ActivityPopupLogos/Download.webp" alt="download" className="w-5 h-5"/>
                            </button>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    )
};

export default function HistoryModal({ isOpen, onClose, documents, cost, onDownload }) {
  const [activeTab, setActiveTab] = useState("PO");

  if (!isOpen) return null;
  
  // Sort history items newest first
  const sortedDocuments = {
    PO: [...(documents?.PO?.history || [])].reverse(),
    Invoice: [...(documents?.Invoice?.history || [])].reverse(),
    Quotation: [...(documents?.Quotation?.history || [])].reverse(),
  };
  const sortedCosts = [...(cost?.history || [])].reverse();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold">History</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 text-2xl">&times;</button>
        </div>
        <div className="border-b border-gray-200">
          <nav className="flex space-x-2 px-4">
            <TabButton label="PO" isActive={activeTab === "PO"} onClick={() => setActiveTab("PO")} />
            <TabButton label="Invoice" isActive={activeTab === "Invoice"} onClick={() => setActiveTab("Invoice")} />
            <TabButton label="Quotation" isActive={activeTab === "Quotation"} onClick={() => setActiveTab("Quotation")} />
            <TabButton label="Cost Entries" isActive={activeTab === "Cost Entries"} onClick={() => setActiveTab("Cost Entries")} />
          </nav>
        </div>
        <div className="flex-grow overflow-y-auto">
            {activeTab === 'PO' && <HistoryTable items={sortedDocuments.PO} onDownload={onDownload} />}
            {activeTab === 'Invoice' && <HistoryTable items={sortedDocuments.Invoice} onDownload={onDownload} />}
            {activeTab === 'Quotation' && <HistoryTable items={sortedDocuments.Quotation} onDownload={onDownload} />}
            {activeTab === 'Cost Entries' && <HistoryTable items={sortedCosts} onDownload={() => alert("Cost entries cannot be downloaded.")} />}
        </div>
        <div className="p-4 border-t bg-gray-50 text-right">
            <button onClick={onClose} className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300">Close</button>
        </div>
      </div>
    </div>
  );
}