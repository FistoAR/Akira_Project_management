const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises'); // Using promises version of fs for async/await
const mongoose = require('mongoose');

// Assuming your model is exported like this: module.exports = mongoose.model('Resources', schema);
const {Resources} = require('../../Models/DB_Collections'); 

const router = express.Router();

// Constant for project size limit (50MB)
const MAX_PROJECT_SIZE_BYTES = 50 * 1024 * 1024;

// --- Multer Configuration (from your code) ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // It's good practice to ensure the directory exists
    const dir = 'Images/Resources/';
    fs.mkdir(dir, { recursive: true })
      .then(() => cb(null, dir))
      .catch(err => cb(err));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now();
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

// In your backend's /middleware/upload.js or equivalent file

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    // A better way to check mimetypes and extensions
    const allowedMimetypes = [
        'image/jpeg', 
        'image/png', 
        'application/pdf', 
        'application/msword', 
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/zip', // <-- ADD THIS
        'application/x-zip-compressed' // <-- AND/OR THIS FOR MORE COMPATIBILITY
    ];
    const allowedExtensions = ['.jpg', '.jpeg', '.webp', '.pdf', '.doc', '.docx', '.zip']; // <-- ADD .zip

    const fileExt = path.extname(file.originalname).toLowerCase();
    
    if (allowedMimetypes.includes(file.mimetype) && allowedExtensions.includes(fileExt)) {
      return cb(null, true);
    }
    cb(new Error('Error: File type not supported!'));
  }
});

router.post('/:projectId/files', upload.array('files', 10), async (req, res) => {
  // Multer middleware runs first. req.files will be populated on success.
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "No files were uploaded." });
    }

    const { projectId } = req.params;
    let resource = await Resources.findOne({ projectId });

    // --- KEY CHANGE: FIND OR CREATE LOGIC ---
    let isNewResource = false;
    if (!resource) {
      // If no resource document exists for this project, create a new one in memory.
      // It will be saved to the DB later if all checks pass.
      isNewResource = true;
      resource = new Resources({
        projectId: projectId,
        // Get employeeID from the form-data body or from an auth token (preferred)
        employeeID: req.body.employeeID || null 
      });
    }
    // --- END OF KEY CHANGE ---

    // Calculate the total size of newly uploaded files
    const totalNewSize = req.files.reduce((sum, file) => sum + file.size, 0);

    // Check if adding these files exceeds the total project storage limit
    if (resource.size + totalNewSize > MAX_PROJECT_SIZE_BYTES) {
      // Clean up the uploaded files as they cannot be saved
      await Promise.all(req.files.map(file => fs.unlink(file.path)));
      return res.status(413).json({ message: 'Adding these files would exceed the project storage limit of 50MB.' });
    }

    // Map the uploaded file data to the format needed for our schema
    const filesToSave = req.files.map(file => ({
      filename: file.originalname,
      filepath: file.path.replace(/\\/g, "/"), // Normalize slashes for consistency
      size: file.size
    }));

    // Add the new file objects to the document's 'files' array
    resource.files.push(...filesToSave);
    // Increment the total project size
    resource.size += totalNewSize;
    
    // Save the document. Mongoose handles whether this is an INSERT (for a new doc)
    // or an UPDATE (for an existing doc).
    const savedResource = await resource.save();
    
    const successMessage = isNewResource
      ? `New resource container created and ${filesToSave.length} file(s) added successfully.`
      : `${filesToSave.length} file(s) added to existing project resources.`;

    res.status(201).json({ 
        message: successMessage,
        data: savedResource
    });

  } catch (error) {
    console.error("File upload error:", error);
    // If any server error occurs after files are uploaded, try to clean them up.
    if (req.files) {
      await Promise.all(req.files.map(file => fs.unlink(file.path).catch(e => console.error("Cleanup failed:", e))));
    }
    res.status(500).json({ message: "An unexpected error occurred during file upload.", error: error.message });
  }
});

router.post('/:projectId/links', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { links, employeeID } = req.body;

    // Basic validation
    if (!links || !Array.isArray(links) || links.length === 0) {
      return res.status(400).json({ message: "Request body must contain a non-empty 'links' array." });
    }

    // Find the resource document. Use findOneAndUpdate with upsert for efficiency.
    // 'upsert: true' will create the document if it doesn't exist.
       const updatedResource = await Resources.findOneAndUpdate(
      { projectId },
      { 
        $push: { links: { $each: links } }, // Add all links from the array
        $setOnInsert: { employeeID: employeeID || "" } // Set employeeID only on creation
      },
      { new: true, upsert: true, runValidators: true } // Options
      
    );
    res.status(201).json({
      message: `${links.length} link(s) added successfully.`,
      data: updatedResource
    });
  } catch (error) {
    console.error("Add links error:", error);
    if (error instanceof mongoose.Error.ValidationError) {
        return res.status(400).json({ message: "Validation failed.", error: error.message });
    }
    res.status(500).json({ message: "An unexpected server error occurred.", error: error.message });
  }
});

router.get('/:projectId', async (req, res) => {
  try {
    const resource = await Resources.findOne({ projectId: req.params.projectId });
    if (!resource) {
      return res.status(200).json({ message: 'No resources found for this project.' });
    }
    res.status(200).json({ data: resource });
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
});


// This is an alternative, but the $pull/$inc solution above is preferred.
router.delete('/:projectId/files/:fileId', async (req, res) => {
  try {
    const { projectId, fileId } = req.params;
    const resource = await Resources.findOne({ projectId });

    if (!resource) {
      return res.status(404).json({ message: 'Project resource not found.' });
    }
    
    // Find the file using the .id() helper
    const fileToDelete = resource.files.id(fileId);
    if (!fileToDelete) {
      return res.status(404).json({ message: 'File not found in this project.' });
    }

    // 1. Delete the physical file
    await fs.unlink(fileToDelete.filepath);

    // 2. Decrement the total size
    resource.size -= fileToDelete.size;

    // 3. Use the array's native 'pull' method to remove the subdocument
    resource.files.pull(fileId); // This is often more reliable

    // 4. Save the parent document
    await resource.save();

    res.status(200).json({ message: 'File deleted successfully.' });
  } catch (error) {
    // ... same error handling
  }
});


router.delete('/:projectId/links/:linkId', async (req, res) => {
    try {
        const { projectId, linkId } = req.params;

        const result = await Resources.updateOne(
            { projectId },
            { $pull: { links: { _id: linkId } } }
        );

        if (result.nModified === 0) {
            return res.status(404).json({ message: 'Link not found or already deleted.' });
        }

        res.status(200).json({ message: 'Link deleted successfully.' });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});


module.exports = router;