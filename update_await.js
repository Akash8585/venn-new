const fs = require('fs');
const path = require('path');

// Function to check if a file has a specific pattern
function hasPattern(filePath, pattern) {
  const content = fs.readFileSync(filePath, 'utf8');
  return content.includes(pattern);
}

// Function to replace patterns in file
function replacePattern(filePath, pattern, replacement) {
  let content = fs.readFileSync(filePath, 'utf8');
  
  // Replace the pattern
  content = content.replace(pattern, replacement);
  
  // Write back to file
  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated in ${filePath}`);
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
const pattern = 'const gmail = getGmailClient(accessToken);';
const replacement = 'const gmail = await getGmailClient(accessToken);';

// Process all files
walkDir(apiDir, (filePath) => {
  if (filePath.endsWith('.ts') && hasPattern(filePath, pattern)) {
    replacePattern(filePath, pattern, replacement);
  }
});

console.log('Await update completed!'); 