const mongoose = require("mongoose");

const MAX_PROJECT_SIZE_BYTES = 50 * 1024 * 1024;

//------------------------------------------------------------------------------------ Activity

const InitiateClient = new mongoose.Schema(
  {
    clientId: String,
    industrySegment: String,
    manufacturersOf: String,
    companyName: String,
    website: String,
    address: String,
    supplierLogo: String,
    projectName: String,
    projectCategory: String,
    projectDescription: String,
    nextFollowupDate: String,
    remarks: String,
    projectType: String,
    active: { type: Number, default: 1 },
    dropStatus: { type: Number, default: 0 },
    alive: { type: Number, default: 0 },
    employeeID: { type: String, default: "" },
    accessGrantedTo: [
      {
        employeeId: { type: String, required: true },
        grantedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

InitiateClient.pre("save", async function (next) {
  if (this.clientId) return next();

  try {
    const lastClient = await this.constructor
      .findOne({ clientId: { $regex: /^AKIRA_CL_/ } })
      .sort({ createdAt: -1 });

    let nextNumber = 1;

    if (lastClient && lastClient.clientId) {
      const lastNumber = parseInt(lastClient.clientId.split("_").pop());
      nextNumber = lastNumber + 1;
    }

    this.clientId = `AKIRA_CL_${String(nextNumber).padStart(4, "0")}`;
    next();
  } catch (err) {
    next(err);
  }
});

const ContactPerson = new mongoose.Schema(
  {
    clientId: { type: String, required: true },
    contactPerson: { type: String },
    contactNumber: { type: String },
    emailId: { type: String },
    designation: { type: String },
  },
  { timestamps: true }
);

const OnTrackClient = new mongoose.Schema(
  {
    clientId: { type: String, required: true },
    contactPersonID: { type: String },
    nextFollowupDate: { type: String, default: "" },
    remarks: { type: String, default: "" },
    employeeId: { type: String, default: "" },
    dropStatus: { type: Number, default: 0 },
    mom: {
      date: { type: String },
      startTime: { type: String },
      endTime: { type: String },
      agenda: { type: String },
      clientResponsibilities: { type: String },
      hostResponsibilities: { type: String },
      finalOutcome: { type: String },
    },
    proposalDocument: {
      type: [
        {
          originalName: { type: String, required: true },
          path: { type: String, required: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const DocumentItemSchema = new mongoose.Schema(
  {
    path: { type: String, default: "" },
    filename: { type: String, default: "" },
    convertedFileName: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: String, default: "" },
    updatedBy: { type: String, default: "" },
    remarks: { type: String, default: "" },
    status: {
      type: String,
      enum: ["accepted", "denied", "requested"],
      default: "requested",
    },
    notificationFlag: { type: Array, default: [] },
  },
  { _id: true }
);

const DocumentTypeSchema = new mongoose.Schema(
  {
    finalized: {
      path: { type: String, default: "" },
      filename: { type: String, default: "" },
      convertedFileName: { type: String, default: "" },
      finalizedAt: { type: String, default: "" },
      finalizedBy: { type: String, default: "" },
      historyId: { type: String, default: "" },
    },
    history: [DocumentItemSchema],
  },
  { _id: false }
);

const CostItemSchema = new mongoose.Schema(
  {
    category: { type: String, required: true },
    item: { type: String, required: true },
    amount: { type: String, required: true },
  },
  { _id: false }
);

const CostEntryVersionSchema = new mongoose.Schema(
  {
    costType: { type: String, default: "INR" },

    items: [CostItemSchema],
    status: {
      type: String,
      enum: ["accepted", "denied", "requested"],
      default: "requested",
    },
    updatedAt: { type: String, default: "" },
    updatedBy: { type: String, default: "" },
    remarks: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    notificationFlag: { type: Array, default: [] },
  },
  { _id: true }
);

const CostEntrySchema = new mongoose.Schema(
  {
    finalized: {
      costType: { type: String, default: "INR" },
      items: [CostItemSchema],
      finalizedAt: { type: String, default: "" },
      finalizedBy: { type: String, default: "" },
      historyId: { type: String, default: "" },
    },
    history: [CostEntryVersionSchema],
  },
  { _id: false }
);

const BudgetarySchema = new mongoose.Schema(
  {
    clientId: { type: String, required: true, unique: true },
    employeeId: { type: String, default: "" },
    contactPersonID: { type: String },
    nextFollowupDate: { type: String, default: "" },

    financialDetails: {
      accountNumber: { type: String, default: "" },
      ifscCode: { type: String, default: "" },
      bankName: { type: String, default: "" },
      accountHolderName: { type: String, default: "" },
      clientGstNo: { type: String, default: "" },
    },

    documents: {
      po: DocumentTypeSchema,
      invoice: DocumentTypeSchema,
      quotation: DocumentTypeSchema,
    },

    costEntry: CostEntrySchema,
  },
  { timestamps: true }
);

const OutcomeClient = new mongoose.Schema(
  {
    clientId: { type: String, required: true },
    employeeID: { type: String, default: "" },
    projectStatus: { type: String, required: true },
    onBoarded: {
      startDate: { type: String, default: "" },
      reviewDate: { type: String, default: "" },
      expectedCompletionDate: { type: String, default: "" },
    },
    pending: {
      date: { type: String, default: "" },
      remarks: { type: String, default: "" },
    },
    canceled: {
      date: { type: String, default: "" },
      remarks: { type: String, default: "" },
    },
    uploadedFiles: [
      {
        path: { type: String, default: "" },
        filename: { type: String, default: "" },
        originalName: { type: String, default: "" },
      },
    ],
    added: { type: String, default: "0" },
  },
  { timestamps: true }
);

const ProjectCategory = new mongoose.Schema(
  {
    category: { type: String, required: true },
  },
  { timestamps: true }
);

const Department = new mongoose.Schema(
  {
    category: { type: String, required: true },
    projectType: { type: String, enum: ["Concurrent", "Sequential", "Both"], default: "Both" },
  },
  { timestamps: true }
);

const Designation = new mongoose.Schema(
  {
    category: { type: String, required: true },
  },
  { timestamps: true }
);

//------------------------------------------------------------------------------------ Employee Details

const EmployeeDetails = new mongoose.Schema(
  {
    employeeName: { type: String, required: true },
    userName: { type: String, required: true, unique: true },
    emailId: { type: String, default: "" },
    password: { type: String, required: true },
    contactNumber: { type: Number, default: "" },
    role: { type: String, required: true },
    department: { type: String, default: "" },
    designation: { type: String, default: "" },
    doj: { type: String, default: "" },
    gender: { type: String, default: "" },
    profile: { type: String },
    dob: { type: String, default: "" },
    workingStatus: { type: String, default: "" },
    ctc: { type: Number, default: 0 },
  },
  { timestamps: true }
);

//------------------------------------------------------------------------------------ Project

const correction_date = new mongoose.Schema(
  {
    date: { type: Date, default: "" },
    time: { type: String, default: "" },
    employeeID: { type: String, default: "" },
  },
  { timestamps: true, default: "" }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["In Progress", "Hold", "Canceled"],
      required: true,
    },
    changedBy: { type: String },
    reason: { type: String },
  },
  { timestamps: true }
);

const Project_details = new mongoose.Schema(
  {
    clientId: { type: String, required: true },
    employeeID: { type: String, default: "" },
    colorCode: {
      name: { type: String, required: true },
      code: { type: String, required: true },
    },
    priority: { type: String, default: "Medium" },
    percentage: { type: Number, default: 0 },
    employees: { type: [String], default: [] },
    accessGrantedTo: [
      {
        employeeId: { type: String, required: true },
        grantedAt: { type: Date, default: Date.now },
      },
    ],
    projectType: { type: String, default: "" },
    correctionDate: [correction_date],
    status: {
      type: String,
      enum: ["In Progress", "Hold", "Canceled"],
      default: "In Progress",
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    alive: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const pointSchema = new mongoose.Schema({
  text: { type: String, default: "" },
  completed: { type: Boolean, default: false },
});

const activitySchema = new mongoose.Schema(
  {
    activityName: { type: String, default: "" },
    employee: { type: String, default: "" },
    description: { type: String, default: "" },
    startDate: { type: String, default: "" },
    endDate: { type: String, default: "" },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    status: { type: String, default: "Not Started" },
    budget: {
      type: [
        {
          costCategory: { type: String, default: "Labour" },
          othersName: { type: String, default: "" },
          cost: { type: Number, default: 0 },
          taskReportId: { type: String, default: "" },
          _id: false,
        },
      ],
      default: [],
    },
    percentage: { type: Number, default: 0 },
    points: [pointSchema],
  },
  { timestamps: true }
);

const task = new mongoose.Schema(
  {
    projectId: { type: String, required: true },
    taskName: { type: String, default: "" },
    employeeID: { type: String, default: "" },
    description: { type: String, default: "" },
    startDate: { type: String, default: "" },
    startTime: { type: String, default: "" },
    endDate: { type: String, default: "" },
    endTime: { type: String, default: "" },
    employee: { type: String, default: "" },
    percentage: { type: Number, default: 0 },
    status: { type: String, default: "Not Started" },
    budget: {
      type: [
        {
          costCategory: { type: String, default: "Labour" },
          othersName: { type: String, default: "" },
          cost: { type: Number, default: 0 },
          taskReportId: { type: String, default: "" },
          _id: false,
        },
      ],
      default: [],
    },
    activities: [activitySchema],
    points: [pointSchema],
  },
  { timestamps: true }
);

const CostCategory = new mongoose.Schema(
  {
    category: { type: String, required: true },
  },
  { timestamps: true }
);

const taskReport = new mongoose.Schema(
  {
    projectId: { type: String, required: true },
    taskId: { type: String, default: "" },
    activityId: { type: String, default: null },
    employeeID: { type: String, default: "" },
    percentage: { type: Number, default: 0 },
    status: { type: String, default: "" },
    outcome: { type: String, default: "" },
    adminRemarks: { type: String, default: "" },
    verifiedBy: { type: String, default: "" },
    verifiedAt: { type: Date, default: "" },
    // Actual worked time logged by employee
    actualStartDate: { type: String, default: "" },
    actualStartTime: { type: String, default: "" },
    actualEndDate: { type: String, default: "" },
    actualEndTime: { type: String, default: "" },
    calculatedManpowerCost: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const taskReportReview = new mongoose.Schema(
  {
    projectId: { type: String, required: true },
    taskId: { type: String, default: "" },
    activityId: { type: String, default: null },
    employeeID: { type: String, default: "" },
    percentage: { type: Number, default: 0 },
    status: { type: String, default: "" },
    budget: {
      type: [
        {
          costCategory: { type: String, default: "" },
          othersName: { type: String, default: "" },
          cost: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    outcome: { type: String, default: "" },
    adminRemarks: { type: String, default: "" },
    verifiedBy: { type: String, default: "" },
    verifiedAt: { type: Date, default: "" },
    // Actual worked time logged by employee
    actualStartDate: { type: String, default: "" },
    actualStartTime: { type: String, default: "" },
    actualEndDate: { type: String, default: "" },
    actualEndTime: { type: String, default: "" },
    calculatedManpowerCost: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const dayReport = new mongoose.Schema(
  {
    projectId: { type: String, required: true },
    taskId: { type: String, default: "" },
    activityId: { type: String, default: null },
    employeeID: { type: String, default: "" },
  },
  { timestamps: true }
);

const dateChangeRequestSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["denied", "approved", "requested"],
      default: "requested",
    },
    startDate: { type: String, default: "" },
    startTime: { type: String, default: "" },
    endDate: { type: String, default: "" },
    endTime: { type: String, default: "" },
    empRemarks: { type: String, default: "" },
    adminRemarks: { type: String, default: "" },
    updatedBy: { type: String, default: "" },
    updatedTime: { type: String, default: "" },
  },
  { timestamps: true }
);

const taskCommunicate = new mongoose.Schema(
  {
    projectId: { type: String, required: true },
    taskId: { type: String, default: "" },
    activityId: { type: String, default: null },
    employeeID: { type: String, default: "" },

    messages: [
      {
        senderId: { type: String, required: true },
        senderRole: { type: String, required: true },
        message: { type: String, default: "" },
        timestamp: { type: Date, default: Date.now },
      },
    ],

    dateChangeRequest: [dateChangeRequestSchema],

    readReceipts: {
      type: Object,
      default: {
        employee: { lastReadTime: null },
        admin: { lastReadTime: null },
      },
    },
  },
  { timestamps: true }
);

const HistoryRoi = new mongoose.Schema(
  {
    initialBudget: { type: String, default: "0.00" },
    totalBudget: { type: String, default: "" },
    roiPeriod: { type: String, default: "" },
    plannedCost: { type: String, default: "0.00" },
    actualCost: { type: String, default: "0.00" },
    status: {
      type: String,
      enum: ["accepted", "denied", "requested"],
      default: "accepted",
    },
    updatedAt: { type: String, default: "" },
    updatedBy: { type: String, default: "" },
    remarks: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    createdBy: { type: String, default: "" },
    notificationFlag: { type: Boolean, default: false },
  },
  { _id: true }
);

const FinalisedRoi = new mongoose.Schema(
  {
    finalized: {
      initialBudget: { type: String, default: "0.00" },
      totalBudget: { type: String, default: "" },
      roiPeriod: { type: String, default: "" },
      plannedCost: { type: String, default: "0.00" },
      actualCost: { type: String, default: "0.00" },
      finalizedAt: { type: String, default: "" },
      finalizedBy: { type: String, default: "" },
      historyId: { type: String, default: "" },
    },
    history: [HistoryRoi],
  },
  { _id: false }
);

const Roi = new mongoose.Schema(
  {
    projectId: { type: String, required: true, unique: true },
    employeeId: { type: String, default: "" },
    costType: { type: String, default: "INR" },
    ReturnOfInvestment: FinalisedRoi,
  },
  { timestamps: true }
);

const ResourcesFiles = new mongoose.Schema(
  {
    projectId: { type: String, required: true },
    employeeID: { type: String, default: "" },
    files: [
      {
        filename: { type: String, required: true },
        filepath: { type: String, required: true },
        size: { type: Number, required: true },
      },
    ],
    links: [
      {
        linkname: { type: String, required: true },
        linkurl: { type: String, required: true },
      },
    ],
    size: {
      type: Number,
      default: 0,
      max: [MAX_PROJECT_SIZE_BYTES, "Project storage limit of 50MB exceeded."],
    },
  },
  { timestamps: true }
);

const unscheduledTask = new mongoose.Schema(
  {
    taskName: { type: String, default: "" },
    projectName: { type: String, default: "" },
    reportingPerson: { type: String, default: "" },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    reports: { type: String, default: "" },
    outcomes: { type: String, default: "" },
    status: { type: String, default: "In Progress" },
    adminApprovedAt: { type: String, default: "" },
    employeeID: { type: String, default: "" },
  },
  { timestamps: true }
);

//------------------------------------------------------------------------------------ Calendar

const calendar = new mongoose.Schema(
  {
    employeeID: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    eventtype: {
      type: String,
      required: true,
      enum: ["Meeting", "Special day", "Announcement"],
      default: "Meeting",
    },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    date: { type: String, required: true },
    endDate: {
      type: String,
      default: function () {
        return this.date;
      },
    },
    agenda: { type: String, default: "" },
    link: { type: String, default: "" },
    day: {
      type: String,
      enum: ["workingday", "holiday"],
      default: "workingday",
    },
    employees: [
      {
        type: String,
      },
    ],
    formType: {
      type: String,
      enum: ["day", "week", "month"],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

calendar.index({ date: 1, endDate: 1 });
calendar.index({ eventtype: 1 });
calendar.index({ formType: 1 });

calendar.virtual("isMultiDay").get(function () {
  return this.date !== this.endDate;
});

calendar.methods.overlapsWithRange = function (startDate, endDate) {
  const eventStart = new Date(this.date);
  const eventEnd = new Date(this.endDate);
  const rangeStart = new Date(startDate);
  const rangeEnd = new Date(endDate);

  return eventStart <= rangeEnd && eventEnd >= rangeStart;
};

calendar.statics.findInDateRange = function (startDate, endDate) {
  return this.find({
    $or: [
      {
        date: { $gte: startDate, $lte: endDate },
      },
      {
        endDate: { $gte: startDate, $lte: endDate },
      },
      {
        $and: [{ date: { $lte: startDate } }, { endDate: { $gte: endDate } }],
      },
    ],
  }).sort({ date: 1, startTime: 1 });
};

const Initiate = mongoose.model("Client_Initiate", InitiateClient);
const ContactPersons = mongoose.model("Contact_Persons", ContactPerson);
const OnTrack = mongoose.model("Client_OnTrack", OnTrackClient);
const Budgetary = mongoose.model("Client_Budgetary", BudgetarySchema);
const Outcome = mongoose.model("Client_Outcome", OutcomeClient);
const Employee_details = mongoose.model("Employee_details", EmployeeDetails);
const Project_Details = mongoose.model("Project_details", Project_details);
const Tasks = mongoose.model("tasks", task);
const CostCategories = mongoose.model("cost_Categories", CostCategory);
const TaskReports = mongoose.model("taskReports", taskReport);
const TaskReportsReview = mongoose.model("taskReportsReview", taskReportReview);
const DayReport = mongoose.model("dayReport", dayReport);
const TaskCommunicate = mongoose.model("task_Communicate", taskCommunicate);
const Resources = mongoose.model("Resources", ResourcesFiles);
const Projectcategory = mongoose.model("project_categories", ProjectCategory);
const DepartmentCollection = mongoose.model("departments", Department);
const DesignationCollection = mongoose.model("designations", Designation);
const ReturnOfInvestment = mongoose.model("return_Of_Investment", Roi);
const Calendar = mongoose.model("Calendar", calendar);
const UnscheduledTask = mongoose.model("UnscheduledTask", unscheduledTask);

module.exports = {
  Initiate,
  ContactPersons,
  OnTrack,
  Budgetary,
  Outcome,
  Employee_details,
  Project_Details,
  Tasks,
  CostCategories,
  TaskReports,
  TaskReportsReview,
  DayReport,
  TaskCommunicate,
  Resources,
  Projectcategory,
  DepartmentCollection,
  DesignationCollection,
  ReturnOfInvestment,
  Calendar,
  UnscheduledTask,
};
