#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

// Root directory to search
const rootDir = path.join(__dirname, '..', 'app', 'api', 'gmail');

// Regular expressions to match and replace
const importRegex = /import\s+{\s*getServerSession\s*}\s*from\s*['"]next-auth['"];?/g;
const authOptionsRegex = /import\s+{\s*authOptions\s*}\s*from\s*['"]@\/(?:lib|app\/lib)\/auth['"];?/g;
const getGmailClientRegex = /import\s+{\s*getGmailClient\s*}\s*from\s*['"]@\/lib\/gmail['"];?/g;
const sessionCheckRegex = /const\s+session\s*=\s*await\s+getServerSession\(authOptions\);[\s\S]*?(!session[\s\S]*?return NextResponse\.json\([\s\S]*?status:\s*401[\s\S]*?\);|!session\.token[\s\S]*?return NextResponse\.json\([\s\S]*?status:\s*401[\s\S]*?\);|!session\.token\.accessToken[\s\S]*?return NextResponse\.json\([\s\S]*?status:\s*401[\s\S]*?\);)/g;
const accessTokenRegex = /const\s+gmail\s*=\s*getGmailClient\(session\.token\.accessToken\);/g;

// Replacement strings
const clerkAuthImport = 'import { getGmailClient } from "@/lib/clerk-auth";';
const clerkGmailClient = `try {
    // Get authenticated Gmail client using Clerk
    const gmail = await getGmailClient();`;
const clerkErrorCatch = `  } catch (authError) {
    console.error('Authentication error:', authError);
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }`;

// Function to recursively find files
function findFiles(dir, ext, fileList = []) {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      findFiles(filePath, ext, fileList);
    } else if (path.extname(file) === ext) {
      fileList.push(filePath);
    }
  });

  return fileList;
}

// Find all TypeScript files in the API routes
const files = findFiles(rootDir, '.ts');

console.log(`Found ${files.length} files to process.`);

// Process each file
let modifiedFiles = 0;

files.forEach(filePath => {
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;

  // Check if the file uses NextAuth
  if (importRegex.test(content) || authOptionsRegex.test(content)) {
    console.log(`Processing ${filePath}`);

    // Apply replacements
    const newContent = content
      // Replace imports
      .replace(importRegex, '')
      .replace(authOptionsRegex, '')
      .replace(getGmailClientRegex, clerkAuthImport)
      // Replace session check
      .replace(sessionCheckRegex, clerkGmailClient)
      // Replace Gmail client initialization
      .replace(accessTokenRegex, '    // Using Clerk Gmail client');

    // Add catch block if needed
    if (newContent !== content && !newContent.includes('catch (authError)')) {
      // Find the end of the try block or main function block
      const lastClosingBrace = newContent.lastIndexOf('}');
      if (lastClosingBrace !== -1) {
        // Insert catch block before the last closing brace
        const finalContent = newContent.slice(0, lastClosingBrace) + 
                           clerkErrorCatch + 
                           newContent.slice(lastClosingBrace);
        
        fs.writeFileSync(filePath, finalContent, 'utf8');
        modified = true;
      }
    } else if (newContent !== content) {
      fs.writeFileSync(filePath, newContent, 'utf8');
      modified = true;
    }

    if (modified) {
      modifiedFiles++;
      console.log(`Modified ${filePath}`);
    }
  }
});

console.log(`Modified ${modifiedFiles} files.`);

// Find and remove NextAuth types
const typesFile = path.join(__dirname, '..', 'types', 'next-auth.d.ts');
if (fs.existsSync(typesFile)) {
  fs.unlinkSync(typesFile);
  console.log(`Removed ${typesFile}`);
}

// Find and remove NextAuth auth.ts files
const authFiles = [
  path.join(__dirname, '..', 'lib', 'auth.ts'),
  path.join(__dirname, '..', 'app', 'lib', 'auth.ts')
];

authFiles.forEach(file => {
  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
    console.log(`Removed ${file}`);
  }
});

console.log('Auth migration script completed.'); 