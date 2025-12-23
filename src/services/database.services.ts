import { Collection, Db, MongoClient } from 'mongodb'
import dotenv from 'dotenv'
import User from '~/models/User.schema'
import RefreshToken from '~/models/RefreshToken.schema'
dotenv.config()
const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@shoppingcardprojectk20f.7joq4u4.mongodb.net/?appName=shoppingCardProjectK20F3Cluster`
//                           chỗ này lưu passwords mà m ghi code :v
// đưa password ra khỏi src để khi push lên hacker ko thấy đc pw

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
export class DatabaseServices {
  private client: MongoClient
  private db : Db
  constructor() {
    this.client = new MongoClient(uri)
    this.db = this.client.db(process.env.DB_NAME)
  }
  async connect() {
    try {
      // Send a ping to confirm a successful connection
      await this.db.command({ ping: 1 })
      console.log('Pinged your deployment. You successfully connected to MongoDB!')
    } catch (error) {
      console.error(error)
      throw error
    }
  }
  //method connect đến Collection users
  get users(): Collection<User>{
    return this.db.collection(process.env.DB_USERS_COLLECTION as string)
  }

  //method connect đến Collection users
  get refreshTokens(): Collection<RefreshToken>{
    return this.db.collection(process.env.DB_REFRESH_TOKENS_COLLECTION as string)
  }

}
//dependency injection pattern
let databaseServices = new DatabaseServices()
export default databaseServices