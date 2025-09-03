const fs = require('fs');
const path = require('path');

// Function to check if a file has specific import
function hasImport(filePath, importPattern) {
  const content = fs.readFileSync(filePath, 'utf8');
  return content.includes(importPattern);
}

// Function to replace import in file
function replaceImport(filePath, oldImport, newImport) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace the import
  content = content.replace(oldImport, newImport);
  
  // Write back to file
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated imports in ${filePath}`);
}

// Walk through directory recursively
function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    const dirPath = path.join(dir, f);
    const isDirectory = fs.statSync(dirPath).isDirectory();
    if (isDirectory) {
      walkDir(dirPath, callback);
    } else {
      callback(path.join(dir, f));
    }
  });
}

// Find all TS files in the API directory
const apiDir = path.join(__dirname, 'src', 'app', 'api');
const oldImport = 'import { getGmailClient } from "@/lib/gmail"';
const newImport = 'import { getGmailClient } from "@/lib/server/gmail"';

// Process all files
walkDir(apiDir, (filePath) => {
  if (filePath.endsWith('.ts') && hasImport(filePath, oldImport)) {
    replaceImport(filePath, oldImport, newImport);
  }
});

console.log('Import update completed!'); 