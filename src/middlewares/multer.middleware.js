import multer from "multer";
import { v4 as uuidv4} from "uuid";

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, "./public/temp")
    },
    filename: function (req, file, cb) {
        const ext = file.originalname.split('.').pop();
        cb(null, `${uuidv4()}.${ext}`);
    }
  })
  
export const upload = multer({ 
    storage, 
})