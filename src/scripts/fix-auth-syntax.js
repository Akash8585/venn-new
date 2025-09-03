const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const readFileAsync = promisify(fs.readFile);
const writeFileAsync = promisify(fs.writeFile);
const readdirAsync = promisify(fs.readdir);
const statAsync = promisify(fs.stat);

// Find all API route files that need fixing
async function findRouteFiles(dir) {
  const files = [];
  
  // Read all items in the directory
  const items = await readdirAsync(dir);
  
  for (const item of items) {
    const itemPath = path.join(dir, item);
    const stats = await statAsync(itemPath);
    
    if (stats.isDirectory()) {
      // Recursively search directories
      const nestedFiles = await findRouteFiles(itemPath);
      files.push(...nestedFiles);
    } else if (item.endsWith('.ts') && (itemPath.includes('/api/gmail') || itemPath.includes('\\api\\gmail'))) {
      // Check if file contains NextAuth patterns
      try {
        const content = await readFileAsync(itemPath, 'utf8');
        if (content.includes('getServerSession') || 
            content.includes('next-auth') ||
            content.includes('authOptions') ||
            (content.includes('session') && !content.includes('withGoogleAuth'))) {
          files.push(itemPath);
        }
      } catch (err) {
        console.error(`Error reading ${itemPath}:`, err);
      }
    }
  }
  
  return files;
}

// Fix a single file
async function fixFile(filePath) {
  try {
    console.log(`Fixing file: ${filePath}`);
    const content = await readFileAsync(filePath, 'utf8');
    
    // Create new content using withGoogleAuth pattern
    const newContent = transformToClerkAuth(content);
    
    // Skip if no changes needed
    if (newContent === content) {
      console.log(`  No changes needed for ${filePath}`);
      return;
    }
    
    // Write the fixed content back to the file
    await writeFileAsync(filePath, newContent, 'utf8');
    console.log(`  Fixed: ${filePath}`);
  } catch (error) {
    console.error(`Error fixing file ${filePath}:`, error);
  }
}

// Transform file content to use Clerk auth
function transformToClerkAuth(content) {
  // Skip if already using withGoogleAuth
  if (content.includes('withGoogleAuth') && 
      !content.includes('getServerSession') && 
      !content.includes('authOptions')) {
    return content;
  }

  // Replace imports
  let newContent = content
    .replace(/import\s+{\s*getServerSession\s*}\s*from\s*['"]next-auth['"];?/g, '')
    .replace(/import\s+{\s*authOptions\s*}\s*from\s*['"]@\/app\/lib\/auth['"];?/g, '');
  
  // Add withGoogleAuth import if it doesn't exist
  if (!newContent.includes('withGoogleAuth')) {
    // Find the last import statement to add our import after it
    const importLines = newContent.split('\n').filter(line => line.trim().startsWith('import '));
    if (importLines.length > 0) {
      const lastImportLine = importLines[importLines.length - 1];
      const lastImportIndex = newContent.indexOf(lastImportLine) + lastImportLine.length;
      
      newContent = 
        newContent.substring(0, lastImportIndex) + 
        '\nimport { withGoogleAuth } from "@/lib/clerk-auth";' +
        newContent.substring(lastImportIndex);
    } else {
      // If no imports found, add at the beginning
      newContent = 'import { withGoogleAuth } from "@/lib/clerk-auth";\n' + newContent;
    }
  }
  
  // Update getGmailClient import if needed
  if (newContent.includes('getGmailClient') && !newContent.includes('import { getGmailClient } from "@/lib/gmail";')) {
    // Replace the clerk-auth import with gmail import
    newContent = newContent.replace(
      /import\s+{\s*getGmailClient\s*}\s*from\s*['"]@\/lib\/clerk-auth['"];?/g,
      'import { getGmailClient } from "@/lib/gmail";'
    );
    
    // If no replacement was made, add the import
    if (!newContent.includes('import { getGmailClient } from "@/lib/gmail";')) {
      const importLines = newContent.split('\n').filter(line => line.trim().startsWith('import '));
      if (importLines.length > 0) {
        const lastImportLine = importLines[importLines.length - 1];
        const lastImportIndex = newContent.indexOf(lastImportLine) + lastImportLine.length;
        
        newContent = 
          newContent.substring(0, lastImportIndex) + 
          '\nimport { getGmailClient } from "@/lib/gmail";' +
          newContent.substring(lastImportIndex);
      }
    }
  }
  
  // Handle session and NextAuth auth checking pattern
  const sessionPattern = /const\s+session\s*=\s*await\s+getServerSession\(authOptions\);[\s\S]*?if\s*\(\s*!session[^\)]*\)\s*{[\s\S]*?return\s+NextResponse\.json\([^\)]*\)\s*;[\s\S]*?}/g;
  newContent = newContent.replace(sessionPattern, '');
  
  // Handle basic session pattern
  const basicSessionPattern = /const\s+session\s*=\s*await\s+getServerSession\(authOptions\);[\s\S]*?const\s+accessToken\s*=\s*session.*?\?\.token\?\.accessToken;/g;
  newContent = newContent.replace(basicSessionPattern, '');
  
  // Remove auth session check if it exists
  const authCheckPattern = /if\s*\(\s*!accessToken\s*\)\s*{[\s\S]*?return\s+NextResponse\.json\(\s*{\s*error[^\}]*}\s*,\s*{\s*status:\s*401\s*}\s*\);[\s\S]*?}/g;
  newContent = newContent.replace(authCheckPattern, '');
  
  // Ensure we handle a standard POST/GET/PUT/DELETE function
  const methodFunctions = ['GET', 'POST', 'PUT', 'DELETE'];
  
  for (const method of methodFunctions) {
    // Extract the entire function body for the current method
    const functionPattern = new RegExp(`export\\s+async\\s+function\\s+${method}\\([^)]*\\)\\s*{([\\s\\S]*)}\\s*$`, 'g');
    
    newContent = newContent.replace(functionPattern, (match, functionBody) => {
      // If already using withGoogleAuth, leave it alone
      if (match.includes('withGoogleAuth')) {
        return match;
      }
      
      // Extract the actual implementation from the function body
      // Handle patterns with or without accessToken and try/catch blocks
      let implementation = functionBody;
      
      // Simplified implementation
      // Clean up accessToken assignments if they exist
      implementation = implementation.replace(/const\s+accessToken\s*=\s*session\?\.token\?\.accessToken;/, '');
      
      // Adjust Gmail client initialization
      if (implementation.includes('getGmailClient(accessToken)')) {
        // Leave as is, it's already in the right format
      } else if (implementation.includes('await getGmailClient()')) {
        implementation = implementation.replace(
          /const\s+gmail\s*=\s*await\s+getGmailClient\(\);/g,
          '// Get Gmail client with access token\n  const gmail = getGmailClient(accessToken);'
        );
      }
      
      // Create withGoogleAuth wrapper
      return `export async function ${method}(${method === 'GET' ? '' : 'request: Request'}) {
  return withGoogleAuth(async (accessToken) => {
    try {${implementation.includes('try {') ? 
          implementation.substring(implementation.indexOf('try {') + 5, implementation.lastIndexOf('catch')) : 
          implementation}
    } catch (error) {
      console.error('Error:', error);
      return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
    }
  });
}`;
    });
  }
  
  // Clean up any double newlines or other artifacts
  newContent = newContent.replace(/\n\s*\n\s*\n/g, '\n\n');
  
  return newContent;
}

// Main function
async function main() {
  console.log('Finding API route files with NextAuth references...');
  const apiDir = path.join(process.cwd(), 'src', 'app', 'api');
  console.log('Looking in directory:', apiDir);
  
  const routeFiles = await findRouteFiles(apiDir);
  
  console.log(`Found ${routeFiles.length} route files to fix`);
  
  // Process each file
  for (const file of routeFiles) {
    await fixFile(file);
  }
  
  console.log('Done!');
}

main().catch(console.error); 