const express = require("express");
const router = express.Router();
const { Calendar } = require("../../Models/DB_Collections");

router.get("/", async (req, res) => {
  try {
    const events = await Calendar.find().sort({ date: 1, startTime: 1 });

    res.json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    console.error("Get all events error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching events",
      error: error.message,
    });
  }
});

router.get("/range", async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "startDate and endDate query parameters are required",
      });
    }

    const events = await Calendar.find({
      $or: [
        { date: { $gte: startDate, $lte: endDate } },
        { endDate: { $gte: startDate, $lte: endDate } },
        {
          $and: [{ date: { $lte: startDate } }, { endDate: { $gte: endDate } }],
        },
      ],
    }).sort({ date: 1, startTime: 1 });

    res.json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    console.error("Get events by range error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching events by date range",
      error: error.message,
    });
  }
});

router.get("/date/:date", async (req, res) => {
  try {
    const { date } = req.params;

    const events = await Calendar.find({
      $or: [
        { date: date },
        {
          $and: [{ date: { $lte: date } }, { endDate: { $gte: date } }],
        },
      ],
    }).sort({ startTime: 1 });

    res.json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    console.error("Get events by date error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching events for date",
      error: error.message,
    });
  }
});

router.get("/employee/:name", async (req, res) => {
  try {
    const { name } = req.params;

    const events = await Calendar.find({
      employees: name,
    }).sort({ date: 1, startTime: 1 });

    res.json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    console.error("Get events by employee error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching events for employee",
      error: error.message,
    });
  }
});

router.get("/type/:eventtype", async (req, res) => {
  try {
    const { eventtype } = req.params;

    const events = await Calendar.find({
      eventtype: eventtype,
    }).sort({ date: 1, startTime: 1 });

    res.json({
      success: true,
      count: events.length,
      data: events,
    });
  } catch (error) {
    console.error("Get events by type error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching events by type",
      error: error.message,
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const event = await Calendar.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    res.json({
      success: true,
      data: event,
    });
  } catch (error) {
    console.error("Get event by ID error:", error);

    if (error.kind === "ObjectId") {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    res.status(500).json({
      success: false,
      message: "Error fetching event",
      error: error.message,
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      title,
      eventtype,
      startTime,
      endTime,
      date,
      endDate,
      agenda,
      link,
      day,
      employees,
      formType,
      employeeID,
    } = req.body;

    const requiredFields = { title, eventtype, date, formType, employeeID };

    for (const [key, value] of Object.entries(requiredFields)) {
      if (!value) {
        return res.status(400).json({
          success: false,
          message: `${key.at(0).toUpperCase() + key.slice(1)} is a required field`,
        });
      }
    }

    const eventData = {
      title,
      eventtype,
      startTime: startTime || "",
      endTime: endTime || "",
      date,
      endDate: endDate || date,
      agenda: agenda || "",
      link: link || "",
      day: day || "workingday",
      employees: employees || [],
      formType,
      employeeID,
    };

    const event = await Calendar.create(eventData);

    if (req.io) {
      req.io.to("calendar_room").emit("calendar_event_created", {
        success: true,
        data: event,
      });
    }

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    console.error("Create event error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        error: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: "Error creating event",
      error: error.message,
    });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const allowedUpdates = [
      "title",
      "eventtype",
      "startTime",
      "endTime",
      "date",
      "endDate",
      "agenda",
      "link",
      "day",
      "employees",
      "formType",
    ];

    const updates = {};
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const event = await Calendar.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    if (req.io) {
      req.io.to("calendar_room").emit("calendar_event_updated", {
        success: true,
        data: event,
      });
    }

    res.json({
      success: true,
      message: "Event updated successfully",
      data: event,
    });
  } catch (error) {
    console.error("Update event error:", error);

    if (error.kind === "ObjectId") {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        error: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: "Error updating event",
      error: error.message,
    });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const event = await Calendar.findByIdAndDelete(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    if (req.io) {
      req.io.to("calendar_room").emit("calendar_event_deleted", {
        success: true,
        eventId: req.params.id,
        empID: event.employeeID,
        title: event.title,
      });
    }

    res.json({
      success: true,
      message: "Event deleted successfully",
      data: event,
    });
  } catch (error) {
    console.error("Delete event error:", error);

    if (error.kind === "ObjectId") {
      return res.status(404).json({
        success: false,
        message: "Event not found",
      });
    }

    res.status(500).json({
      success: false,
      message: "Error deleting event",
      error: error.message,
    });
  }
});

router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "Calendar service is running",
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
