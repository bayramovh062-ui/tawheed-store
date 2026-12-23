const env = require('./config/env')
const app = require('./app')

const PORT = env.PORT
app.listen(PORT, () => {
    console.log(`server is working on http://localhost:${PORT}`)
})