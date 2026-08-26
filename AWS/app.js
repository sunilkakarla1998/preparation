async function uploadFile() {

    try {

        const file =
            document.getElementById("fileInput").files[0];

        if (!file) {
            alert("Please select a file");
            return;
        }

        // Step 1:
        // Get Presigned URL

        const response = await fetch(
            `http://localhost:3000/presigned-url?fileName=${encodeURIComponent(file.name)}&contentType=${encodeURIComponent(file.type)}`
        );

        const data = await response.json();
        console.log({data}); 
        
        if (!data.success) {
            throw new Error("Failed to get upload URL");
        }

        const uploadUrl = data.uploadUrl;

        // Step 2:
        // Upload directly to S3

        const uploadResponse = await fetch(
            uploadUrl,
            {
                method: "PUT",
                headers: {
                    "Content-Type": file.type
                },
                body: file
            }
        );

        if (!uploadResponse.ok) {
            throw new Error("Upload failed");
        }

        document.getElementById("status").innerHTML =
            "File uploaded successfully";

    } catch (err) {

        console.error(err);

        document.getElementById("status").innerHTML =
            err.message;
    }
}