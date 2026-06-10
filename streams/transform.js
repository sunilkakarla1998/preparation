const fs = require('fs');
const { Transform } = require('stream');

// Create a custom Transform Stream
const censorTransform = new Transform({
  transform(chunk, encoding, callback) {
    // Convert the incoming data chunk (buffer) into a string
    let logData = chunk.toString();

    // Regex pattern matching a basic 16-digit credit card number
    const creditCardRegex = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g;

    // Modify/Transform the chunk data on the fly
    const sanitizedData = logData.replace(creditCardRegex, 'XXXX-XXXX-XXXX-XXXX');

    // Push the newly transformed chunk back into the pipeline
    this.push(sanitizedData);
    
    // Signal that this chunk is done processing
    callback();
  }
});

// Setup the Production Data Pipeline
const readableSource = fs.createReadStream('raw_transactions.log'); // 1. Source
const writableDestination = fs.createWriteStream('secure_analytics.log'); // 3. Destination

// 2. Connect the components using .pipe()
readableSource
  .pipe(censorTransform)   // Data enters raw -> gets modified here
  .pipe(writableDestination); // Cleansed data goes out to disk

writableDestination.on('finish', () => {
  console.log('Data scrubbing complete! The output file is safe to upload.');
});