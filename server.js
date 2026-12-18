const express = require('express');
const { MongoClient } = require('mongodb');
const cheerio = require('cheerio');
const axios = require('axios');
const path = require('node:path');

const app = express();
const mongo = new MongoClient(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/news');
const news = mongo.db().collection('scrapedNews');
app.use(express.static(path.join(__dirname, 'views')));

app.get('/all', async (req, res) => {
    try {
        res.json(await news.find({}).toArray());
    } catch {
        res.sendStatus(503);
    }
});

app.get('/scrape', async (req, res) => {
    try {
        const response = await axios.get('https://www.cnn.com/world', {
            timeout: 10000, maxContentLength: 5000000, maxRedirects: 0
        });
        const $ = cheerio.load(response.data);
        const titles = $('span.cd__headline-text').map((_, el) => $(el).text().trim()).get();
        const writes = [...new Set(titles.filter(Boolean))].map(title => ({
            updateOne: { filter: { title }, update: { $set: { title } }, upsert: true }
        }));
        if (writes.length) await news.bulkWrite(writes);
        res.send('scraping done');
    } catch {
        res.sendStatus(502);
    }
});

if (require.main === module) app.listen(process.env.PORT || 3000);
module.exports = app;
