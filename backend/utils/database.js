const fs = require('fs').promises;
const path = require('path');

class Database {
  constructor(fileName) {
    this.filePath = path.join(__dirname, '../data', `${fileName}.json`);
    this.data = [];
    this.load();
  }

  async load() {
    try {
      const fileContent = await fs.readFile(this.filePath, 'utf-8');
      this.data = JSON.parse(fileContent);
    } catch (error) {
      // If file doesn't exist, create it with empty array
      this.data = [];
      await this.save();
    }
  }

  async save() {
    try {
      await fs.writeFile(this.filePath, JSON.stringify(this.data, null, 2));
    } catch (error) {
      console.error('Error saving to database:', error);
    }
  }

  async findAll() {
    await this.load();
    return this.data;
  }

  async findById(id) {
    await this.load();
    return this.data.find(item => item.id === id);
  }

  async findOne(predicate) {
    await this.load();
    return this.data.find(predicate);
  }

  async find(predicate) {
    await this.load();
    return this.data.filter(predicate);
  }

  async create(item) {
    await this.load();
    this.data.push(item);
    await this.save();
    return item;
  }

  async update(id, updates) {
    await this.load();
    const index = this.data.findIndex(item => item.id === id);
    if (index !== -1) {
      this.data[index] = { ...this.data[index], ...updates };
      await this.save();
      return this.data[index];
    }
    return null;
  }

  async delete(id) {
    await this.load();
    const index = this.data.findIndex(item => item.id === id);
    if (index !== -1) {
      const deleted = this.data.splice(index, 1);
      await this.save();
      return deleted[0];
    }
    return null;
  }
}

module.exports = Database;
