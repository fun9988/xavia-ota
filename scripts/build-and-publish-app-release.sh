#!/bin/bash

# Check if the correct number of arguments are provided
if [ "$#" -lt 3 ] || [ "$#" -gt 4 ]; then
  echo "Usage: $0 <runtimeVersion> <xavia-ota-url> <upload-key> [rollout-percentage]"
  exit 1
fi

# Get the current commit hash and message
commitHash=$(git rev-parse HEAD)
commitMessage=$(git log -1 --pretty=%B)

# Assign arguments to variables
runtimeVersion=$1
serverHost=$2
uploadKey=$3
if [ "$#" -eq 4 ]; then
  rolloutPercentage=$4
else
  rolloutPercentage=100
fi

if ! [[ "$rolloutPercentage" =~ ^[0-9]+$ ]] || [ "$rolloutPercentage" -gt 100 ]; then
  echo "rollout-percentage must be an integer from 0 to 100"
  exit 1
fi

# Generate a timestamp for the output folder
timestamp=$(date -u +%Y%m%d%H%M%S)
outputFolder="../ota-builds/$timestamp"

# Ask the user to confirm the hash, commit message, runtime version, and output folder
echo "Output Folder: $outputFolder"
echo "Runtime Version: $runtimeVersion"
echo "Rollout Percentage: $rolloutPercentage"
echo "Commit Hash: $commitHash"
echo "Commit Message: $commitMessage"

read -p "Do you want to proceed with these values? (y/n): " confirm

if [ "$confirm" != "y" ]; then
  echo "Operation cancelled by the user."
  exit 1
fi

rm -rf $outputFolder
mkdir -p $outputFolder

# Run expo export with the specified output folder
npx expo export --output-dir $outputFolder

# Extract expo config property from app.json and save to expoconfig.json
jq '.expo' app.json > $outputFolder/expoconfig.json


# Zip the output folder
cd $outputFolder  
zip -q -r ${timestamp}.zip .


# Upload the zip file to the server
curl -X POST $serverHost/api/upload -F "file=@${timestamp}.zip" -F "runtimeVersion=$runtimeVersion" -F "commitHash=$commitHash" -F "commitMessage=$commitMessage" -F "uploadKey=$uploadKey" -F "rolloutPercentage=$rolloutPercentage"

echo ""

echo "Uploaded to $serverHost/api/upload"
cd ..

# Remove the output folder and zip file
rm -rf $outputFolder

echo "Removed $outputFolder"
echo "Done"
