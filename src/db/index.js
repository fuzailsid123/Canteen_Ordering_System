import mongoose from "mongoose";

const connect = async() => {
    try {
        const connectionInstance = await mongoose.connect(`${process.env.MONGO_DB_URI}/${process.env.DB_NAME}`) 
        const {name} = connectionInstance.connection
        console.log(`Connect to ${name}`)
    } catch (error) {
        console.log("MONGODB connection FAILED ", error);
        process.exit(1)
    }
}

export default connect 