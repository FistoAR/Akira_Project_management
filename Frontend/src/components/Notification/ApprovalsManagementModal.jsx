import React, { useState, useMemo } from "react";
import { X, CheckCircle, XCircle, Clock, Search, Filter, ArrowRight } from "lucide-react";

const ApprovalsManagementModal = ({ 
  onClose, 
  notifications, 
  onStatusUpdate, 
  onAdminMarkAsRead,
  userRole,
  user
}) => {
  const [activeStatus, setActiveStatus] = useState("Requested");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("All");

  const activityTypes = ["Budgetary", "Po (Purchase Order)", "Invoice", "Quotation"];

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      const type = n.subType || "General";
      if (!activityTypes.includes(type)) return false;

      const status = n.budgetarySubType || n.activitySubType || n.status || "Requested";
      const matchesStatus = status === activeStatus;
      
      const matchesType = filterType === "All" || type === filterType;

      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        (n.projectName || "").toLowerCase().includes(searchLower) ||
        (n.employeeName || "").toLowerCase().includes(searchLower);

      return matchesStatus && matchesType && matchesSearch;
    });
  }, [notifications, activeStatus, searchTerm, filterType]);

  const categories = ["All", ...activityTypes];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-[2vw]">
      <div className="bg-white rounded-2xl w-[75%] h-[90%] flex flex-col shadow-2xl overflow-hidden border border-gray-200">
        
        {/* Header */}
        <div className="bg-white border-b border-gray-100 px-[2vw] py-[1.2vw] flex justify-between items-center">
          <div>
            <h2 className="text-[1.4vw] font-bold text-gray-900">Approvals & Rejections Management</h2>
            <p className="text-[0.8vw] text-gray-500 mt-[0.2vw]">Review and manage all pending requests and historical actions.</p>
          </div>
          <button 
            onClick={onClose}
            className="p-[0.5vw] hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
          >
            <X size="1.5vw" className="text-gray-500" />
          </button>
        </div>

        {/* Stats & Actions Bar */}
        <div className="bg-gray-50/50 px-[2vw] py-[1vw] border-b border-gray-100 flex items-center gap-[2vw]">
          <div className="flex bg-white p-[0.3vw] rounded-xl border border-gray-200 shadow-sm">
            {["Requested", "Approved", "Rejected"].map((status) => {
              const count = notifications.filter(n => {
                const s = n.budgetarySubType || n.activitySubType || n.status || "Requested";
                return s === status && activityTypes.includes(n.subType);
              }).length;
              return (
                <button
                  key={status}
                  onClick={() => setActiveStatus(status)}
                  className={`px-[1.5vw] py-[0.6vw] rounded-lg text-[0.85vw] font-bold transition-all flex items-center gap-[0.5vw] cursor-pointer ${
                    activeStatus === status 
                      ? "bg-blue-600 text-white shadow-md" 
                      : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {status === "Requested" && <Clock size="1vw" />}
                  {status === "Approved" && <CheckCircle size="1vw" />}
                  {status === "Rejected" && <XCircle size="1vw" />}
                  {status}
                  <span className={`text-[0.7vw] px-[0.4vw] py-[0.1vw] rounded-md ${
                    activeStatus === status ? "bg-white/20" : "bg-gray-100"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 relative">
            <Search className="absolute left-[1vw] top-1/2 -translate-y-1/2 text-gray-400" size="1vw" />
            <input 
              type="text" 
              placeholder="Search by project, employee, or task..."
              className="w-full bg-white border border-gray-200 rounded-xl pl-[2.8vw] pr-[1vw] py-[0.6vw] text-[0.85vw] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-[0.5vw]">
            <Filter size="1vw" className="text-gray-400" />
            <select 
              className="bg-white border border-gray-200 rounded-xl px-[1vw] py-[0.6vw] text-[0.8vw] font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto p-[2vw] bg-gray-50/30">
          {filteredNotifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <div className="w-[4vw] h-[4vw] bg-white rounded-full flex items-center justify-center shadow-sm mb-[1vw] border border-gray-100">
                <Search size="1.5vw" className="text-gray-200" />
              </div>
              <p className="text-[1vw] font-semibold">No notifications found</p>
              <p className="text-[0.8vw]">Try adjusting your search or filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-[1vw]">
              {filteredNotifications.map((noti) => (
                <div 
                  key={noti.id}
                  className="bg-white border border-gray-200 rounded-xl p-[1.2vw] shadow-sm hover:shadow-md transition-shadow flex items-center justify-between group"
                >
                  <div className="flex items-center gap-[1.5vw]">
                    <div className={`w-[3vw] h-[3vw] rounded-xl flex items-center justify-center text-[1.5vw] shadow-inner ${
                      activeStatus === "Requested" ? "bg-blue-50" : 
                      activeStatus === "Approved" ? "bg-green-50" : "bg-red-50"
                    }`}>
                      {noti.subType?.charAt(0) || "🔔"}
                    </div>
                    
                    <div>
                      <div className="flex items-center gap-[0.8vw]">
                        <h4 className="text-[1vw] font-bold text-gray-900">{noti.projectName || "General Activity"}</h4>
                        <span className="px-[0.6vw] py-[0.1vw] bg-gray-100 text-gray-600 rounded text-[0.65vw] font-bold uppercase tracking-wider">
                          {noti.subType}
                        </span>
                      </div>
                      <div className="flex items-center gap-[1.5vw] mt-[0.2vw]">
                        <p className="text-[0.85vw] text-gray-600">
                          Requested by <span className="font-bold text-gray-800">{noti.employeeName || "System"}</span>
                        </p>
                        <div className="flex items-center gap-[0.3vw] text-gray-400">
                          <Clock size="0.7vw" />
                          <span className="text-[0.75vw]">{new Date(noti.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                      {noti.remarks && (
                        <p className="text-[0.75vw] text-gray-500 italic mt-[0.5vw]">"{noti.remarks}"</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-[1vw]">
                    {activeStatus === "Requested" && (
                      <div className="flex gap-[0.8vw]">
                        <button 
                          onClick={() => onStatusUpdate(noti.id, "Rejected")}
                          className="px-[1.2vw] py-[0.5vw] bg-white border border-red-200 text-red-600 text-[0.8vw] font-bold rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                        <button 
                          onClick={() => onStatusUpdate(noti.id, "Approved")}
                          className="px-[1.2vw] py-[0.5vw] bg-blue-600 text-white text-[0.8vw] font-bold rounded-lg hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all cursor-pointer flex items-center gap-[0.4vw]"
                        >
                          Approve <ArrowRight size="0.9vw" />
                        </button>
                      </div>
                    )}
                    {activeStatus !== "Requested" && (
                      <div className="text-right">
                        <p className={`text-[0.8vw] font-bold ${
                          activeStatus === "Approved" ? "text-green-600" : "text-red-600"
                        }`}>
                          {activeStatus} 
                        </p>
                        <p className="text-[0.7vw] text-gray-400">
                          {noti.updatedAt ? new Date(noti.updatedAt).toLocaleDateString() : ""}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-gray-100 px-[2vw] py-[1vw] flex justify-between items-center text-gray-500">
          <p className="text-[0.75vw]">Total {activeStatus} items: <span className="font-bold text-gray-800">{filteredNotifications.length}</span></p>
          <div className="flex gap-[2vw]">
            <div className="flex items-center gap-[0.4vw]">
              <div className="w-[0.5vw] h-[0.5vw] bg-blue-600 rounded-full" />
              <span className="text-[0.75vw]">In Review</span>
            </div>
            <div className="flex items-center gap-[0.4vw]">
              <div className="w-[0.5vw] h-[0.5vw] bg-green-600 rounded-full" />
              <span className="text-[0.75vw]">Finalized</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ApprovalsManagementModal;
