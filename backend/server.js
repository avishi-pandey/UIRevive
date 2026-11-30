import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import OpenAI from "openai";
dotenv.config();

const app=express();
app.use(cors());
app.use(express.json());
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024},fileFilter:(req,file,cb)=>{
  const allowed=["image/png","image/jpeg","image/webp"];
  cb(allowed.includes(file.mimetype)?null:new Error("Please upload a PNG, JPEG or WEBP image."),allowed.includes(file.mimetype));
}});
const categories=["Layout","Typography","Colour Contrast","Accessibility","UX"];
const demo={
  score:82,summary:"The interface has a clear foundation. A few refinements could improve readability, consistency and inclusive usability.",
  categories:{
    "Layout":[{issue:"Spacing between content sections may be inconsistent.",severity:"Medium",element:"Section spacing",fix:"Use a consistent spacing scale (for example 8, 16, 24 and 32px) and apply it across sections."}],
    "Typography":[{issue:"Some text hierarchy could be more pronounced.",severity:"Low",element:"Headings and body copy",fix:"Differentiate headings with consistent size, weight and line-height. Keep body text comfortably readable."}],
    "Colour Contrast":[{issue:"Some secondary text may have insufficient contrast.",severity:"High",element:"Secondary text",fix:"Check foreground/background combinations against WCAG contrast targets: 4.5:1 for normal text and 3:1 for large text."}],
    "Accessibility":[{issue:"Image descriptions and keyboard focus states are not verifiable from a screenshot.",severity:"Medium",element:"Images and interactive controls",fix:"Provide meaningful alt text, visible focus states, keyboard navigation and accessible labels."}],
    "UX":[{issue:"Primary actions could be made more visually prominent.",severity:"Low",element:"Primary action",fix:"Use a clear primary button style, action-oriented label and predictable placement."}]
  }
};
app.get("/api/health",(req,res)=>res.json({ok:true,mode:process.env.OPENAI_API_KEY?"ai":"demo"}));
app.post("/api/analyze",upload.single("image"),async(req,res)=>{
 try{
   if(!req.file) return res.status(400).json({error:"Please upload an image to analyze."});
   if(!process.env.OPENAI_API_KEY) return res.json({...demo,mode:"demo"});
   const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
   const base64=req.file.buffer.toString("base64");
   const prompt=`Review this screenshot as an expert UI/UX designer. Context: ${req.body.context||"Not provided"}. Evaluate Layout, Typography, Colour Contrast, Accessibility, and UX. Return ONLY valid JSON matching: {"score":integer 0-100,"summary":"short overview","categories":{"Layout":[{"issue":"...","severity":"High|Medium|Low","element":"...","fix":"..."}],"Typography":[],"Colour Contrast":[],"Accessibility":[],"UX":[]}}. Provide 1-3 specific observations per category. Be cautious: screenshot-only checks cannot confirm keyboard behavior, semantics, or actual measured contrast.`;
   const response=await client.chat.completions.create({
    model:process.env.OPENAI_MODEL||"gpt-4o-mini",temperature:0.2,
    response_format:{type:"json_object"},
    messages:[{role:"user",content:[{type:"text",text:prompt},{type:"image_url",image_url:{url:`data:${req.file.mimetype};base64,${base64}`,detail:"high"}}]}]
   });
   const result=JSON.parse(response.choices[0].message.content);
   for(const cat of categories) if(!Array.isArray(result.categories?.[cat])) result.categories[cat]=[];
   res.json({...result,mode:"ai"});
 }catch(err){console.error(err);res.status(500).json({error:err.message||"Analysis failed. Please try again."});}
});
app.use((err,req,res,next)=>res.status(400).json({error:err.message||"Upload error"}));
const port = process.env.PORT || 5055;

app.listen(port, () => {
  console.log(`UIRevive backend listening on ${port}`);
});