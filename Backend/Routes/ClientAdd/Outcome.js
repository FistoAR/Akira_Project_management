const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require("fs");
const { Initiate, Outcome } = require('../../Models/DB_Collections');

const router = express.Router();


const uploadDir = path.join(__dirname, "../../Images/Outcome");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

const conditionalUpload = (req, res, next) => {
    const contentType = req.get("Content-Type");

    if (contentType && contentType.includes("multipart/form-data")) {
        upload.array("projectFiles", 10)(req, res, (err) => {
            if (err) {
                console.error("Multer error:", err);
                return res.status(400).json({
                    error: "File upload error",
                    message: err.message,
                });
            }
            next();
        });
    } else {
        next();
    }
};

const deleteFileFromSystem = (filePath) => {
    if (filePath && typeof filePath === 'string') {
        const cleanPath = filePath.startsWith('/') ? filePath.substring(1) : filePath;
        const fullPath = path.join(__dirname, '../..', cleanPath);

        fs.unlink(fullPath, (err) => {
            if (err && err.code !== 'ENOENT') {
                console.error('Error deleting file:', fullPath, err);
            }
        });
    }
};


router.post("/", conditionalUpload, async (req, res) => {
    try {
        let clientData;

        if (req.body.projectData) {
            clientData = JSON.parse(req.body.projectData);
        } else {
            clientData = req.body;
        }

        if (req.files && req.files.length > 0) {
            clientData.uploadedFiles = req.files.map((file) => ({
                path: `/Images/Outcome/${file.filename}`,
                filename: file.filename,
                originalName: file.originalname
            }));
        }

        const newOutcome = new Outcome(clientData);
        await Initiate.updateOne(
            { clientId: clientData.clientId },
            { $set: { active: 4 } }
        );
        await newOutcome.save();

        res.status(201).json({
            status: "success",
            message: "Data saved successfully",
            data: newOutcome,
        });
    } catch (err) {
        console.error("Error in Outcome route:", err);

        res.status(500).json({
            error: "Internal Server Error",
            message: err.message,
        });
    }
});


router.get('/', async (req, res) => {
    try {
        const { clientId } = req.query;
        const outcomes = await Outcome.find({ clientId });
        res.json({
            status: "success",
            data: outcomes
        });

    } catch (err) {
        console.error("Error retrieving outcomes:", err);
        res.status(500).json({
            error: 'Internal Server Error',
            message: err.message
        });
    }
});

router.put("/", conditionalUpload, async (req, res) => {
    try {
        let updateData;
        let newFiles = [];

        if (req.files || req.file) {
            updateData = JSON.parse(req.body.updateData || '{}');

            if (req.files && req.files.length > 0) {
                newFiles = req.files.map(file => ({
                    path: `/Images/Outcome/${file.filename}`,
                    filename: file.filename,
                    originalName: file.originalname
                }));
            }
        } else {
            updateData = req.body;
        }

        const { clientId, filesToDelete } = updateData;

        if (!clientId) {
            return res.status(400).json({
                error: "Bad Request",
                message: "clientId is required for update"
            });
        }

        const existingOutcome = await Outcome.findOne({ clientId });
        if (!existingOutcome) {
            return res.status(404).json({
                error: "Not Found",
                message: "Outcome record not found"
            });
        }

        if (filesToDelete && Array.isArray(filesToDelete) && filesToDelete.length > 0) {
            filesToDelete.forEach(fileObj => {
                // Handle both string paths (old data) and objects (new data)
                const filePath = typeof fileObj === 'string' ? fileObj : fileObj.path;
                deleteFileFromSystem(filePath);
            });

            // Delete from database - handle both formats
            const pathsToDelete = filesToDelete.map(fileObj => 
                typeof fileObj === 'string' ? fileObj : fileObj.path
            );
            
            await Outcome.updateOne(
                { clientId },
                { $pull: { uploadedFiles: { path: { $in: pathsToDelete } } } }
            );
        }

        const updateFields = {
            projectStatus: updateData.projectStatus,
            onBoarded: updateData.onBoarded || null,
            pending: updateData.pending || null,
            canceled: updateData.canceled || null,
            updatedAt: new Date()
        };

        if (newFiles.length > 0) {
            await Outcome.updateOne(
                { clientId },
                {
                    $set: updateFields,
                    $push: { uploadedFiles: { $each: newFiles } }
                }
            );
        } else {
            await Outcome.updateOne(
                { clientId },
                { $set: updateFields }
            );
        }

        const updatedOutcome = await Outcome.findOne({ clientId });

        res.status(200).json({
            status: "success",
            message: "Data updated successfully",
            data: updatedOutcome,
        });

    } catch (err) {
        console.error("Error in Outcome update route:", err);

        if (req.files && req.files.length > 0) {
            req.files.forEach(file => {
                const filePath = `/Images/Outcome/${file.filename}`;
                deleteFileFromSystem(filePath);
            });
        }

        res.status(500).json({
            error: "Internal Server Error",
            message: err.message,
        });
    }
});


module.exports = router;