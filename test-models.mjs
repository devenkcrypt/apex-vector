import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI("AIzaSyDexFA554_hnm01eooRqxmtehvbMCKnZI4");

async function listModels() {
  try {
    // SDK-la irukura listModels method use panrom
    const result = await genAI.getGenerativeModel({ model: "gemini-3-flash-preview" }); 
    // Intha API call unga account-la enna models irukkunu list pannum
    console.log("Checking available models...");
    
    // Note: Standard SDK-la direct listModels() function illana, 
    // namma oru simple prompt anuppi check pannalam.
    const response = await result.generateContent("test");
    console.log("Success! Your API Key is working with gemini-3-flash-preview.");
  } catch (error) {
    console.error("Error Detail:", error.message);
    if (error.message.includes("404")) {
      console.log("Sila neram region restrictions-ala model kidaikama irukalam.");
    }
  }
}

listModels();