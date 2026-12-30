const {test, after, beforeEach, describe} = require('node:test')
const assert = require('node:assert')
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const supertest = require('supertest')
const app = require('../app')
const helper = require('./test_helper')
const Blog = require('../models/blog')
const User = require('../models/user')

const api = supertest(app);

describe('when there is initially some blogs saved', () => {
  // Clear the database before each test and add initial blogs
  beforeEach(async () => {
    await Blog.deleteMany({})
    await Blog.insertMany(helper.initialBlogs)

    // Ensure that the user "blogtester" exists in the database for note creation
    const existingUser = await User.findOne({ username: 'blogtester' })
    if (!existingUser) {
      const passwordHash = await bcrypt.hash('password', 10)
      await new User({ username: 'blogtester', passwordHash }).save()
    }
  })


  test('blogs are returned as json', async () => {
    await api
      .get('/api/blogs')
      .expect(200)
      .expect('Content-Type', /application\/json/)
  })

  test('all blogs are returned', async () => {
    const response = await api.get('/api/blogs')

    assert.strictEqual(response.body.length, helper.initialBlogs.length)
  })

  test('property "id" is defined for each blog', async () => {
    const response = await api.get('/api/blogs')

    response.body.forEach(blog => {
      assert.ok(blog.id)
    })
  })

  describe('adding new blogs', () => {
    // Variable to hold the token for authenticated requests
    let token = null

    beforeEach(async () => {
      // login to get a valid token
      const loginResponse = await api
        .post('/api/login')
        .send({ username: 'blogtester', password: 'password' })

      // extract the token from the login response
      token = loginResponse.body.token
    })

    test('a valid blog can be added ', async () => {

      const newBlog = {
        title: 'Test Blog being added',
        author: 'Antoni Remeseiro',
        url: 'http://test.com',
        likes: 5
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)
        .expect('Content-Type', /application\/json/)

      const blogsAtEnd = await helper.blogsInDb()
      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length + 1)

      const contents = blogsAtEnd.map(b => b.title)
      assert(contents.includes('Test Blog being added'))
    })

    test('blog without likes property defaults to 0', async () => {
      const newBlog = {
        title: 'Test Blog without likes',
        url: 'http://test.com',
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(newBlog)
        .expect(201)
        .expect('Content-Type', /application\/json/)

      const blogsAtEnd = await helper.blogsInDb()
      const addedBlog = blogsAtEnd.find(b => b.title === 'Test Blog without likes')
      assert.strictEqual(addedBlog.likes, 0)
    })

    test('blog without title is not added', async () => {
      const missingTitleBlog = {
        author: 'Antoni Remeseiro',
        url: 'http://test.com',
        likes: 5
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(missingTitleBlog)
        .expect(400)

      const blogsAtEnd = await helper.blogsInDb()

      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length)
    })

    test('blog without url is not added', async () => {
      const missingUrlBlog = {
        title: 'Test Blog without url',
        author: 'Antoni Remeseiro',
        likes: 5
      }

      await api
        .post('/api/blogs')
        .set('Authorization', `Bearer ${token}`)
        .send(missingUrlBlog)
        .expect(400)

      const blogsAtEnd = await helper.blogsInDb()

      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length)
    })

    test('Blog without Authorization token is not added', async () => {
      const newBlog = {
        title: 'Test Blog being added without auth token',
        author: 'Antoni Remeseiro',
        url: 'http://test.com',
        likes: 5
      }

      await api
        .post('/api/blogs')
        .send(newBlog)
        .expect(401)

      const blogsAtEnd = await helper.blogsInDb()

      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length)
    })
  });

  describe('deletion of a blog', () => {

    // Variable to hold the token for authenticated requests
    let token = null
    let userId = null

    beforeEach(async () => {
      
      // Ensure that the user "blogtester" exists in the database for note creation
      const existingUser = await User.findOne({ username: 'blogtester' })
      if (!existingUser) {
        const passwordHash = await bcrypt.hash('password', 10)
        await new User({ username: 'blogtester', passwordHash }).save()
      }

      // assign our existing user to the variable userId for later use
      userId = existingUser._id

      // login to get a valid token
      const loginResponse = await api
        .post('/api/login')
        .send({ username: 'blogtester', password: 'password' })

      // extract the token from the login response
      token = loginResponse.body.token

    })
    
    test('a blog can be deleted', async () => {
      // make sure we have a blog to delete, and that it belongs to the correct user
      const blogToDelete = await helper.addBlogToDeleteToDb(userId)

      await api
        .delete(`/api/blogs/${blogToDelete.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(204)

      const blogsAtEnd = await helper.blogsInDb()

      const ids = blogsAtEnd.map(n => n.id)
      assert(!ids.includes(blogToDelete.id))

      // since we inserted a blog to delete, the length of blogs at end should be equal to the initial blogs length
      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length)
    })
  })

  describe('updating a blog', () => {
    test('a blog can be updated', async () => {
      const blogsAtStart = await helper.blogsInDb()
      const blogToUpdate = blogsAtStart[0]

      const newLikes = blogToUpdate.likes + 1;
      const updatedBlogData = {
        title: blogToUpdate.title,
        author: blogToUpdate.author,
        url: blogToUpdate.url,
        likes: newLikes // Increment likes by 1
      }

      await api
        .put(`/api/blogs/${blogToUpdate.id}`)
        .send(updatedBlogData)
        .expect(200)
        .expect('Content-Type', /application\/json/)

      const blogsAtEnd = await helper.blogsInDb()
      const updatedBlog = blogsAtEnd.find(b => b.id === blogToUpdate.id)

      assert.strictEqual(updatedBlog.title, blogToUpdate.title)
      assert.strictEqual(updatedBlog.author, blogToUpdate.author)
      assert.strictEqual(updatedBlog.url, blogToUpdate.url)
      assert.strictEqual(updatedBlog.likes, newLikes)
    })
  });
});

describe('when there is initially one user in db', () => {
  beforeEach(async () => {
    await User.deleteMany({})

    const passwordHash = await bcrypt.hash('sekret', 10)
    const user = new User({ username: 'root', passwordHash })

    await user.save()
  })

  test('creation succeeds with a fresh username', async () => {
    const usersAtStart = await helper.usersInDb()

    const newUser = {
      username: 'mluukkai',
      name: 'Matti Luukkainen',
      password: 'salainen',
    }

    await api
      .post('/api/users')
      .send(newUser)
      .expect(201)
      .expect('Content-Type', /application\/json/)

    const usersAtEnd = await helper.usersInDb()
    assert.strictEqual(usersAtEnd.length, usersAtStart.length + 1)

    const usernames = usersAtEnd.map(u => u.username)
    assert(usernames.includes(newUser.username))
  })

  test('creation fails with proper statuscode and message if username already taken', async () => {
    const usersAtStart = await helper.usersInDb()

    const newUser = {
      username: 'root',
      name: 'Superuser',
      password: 'salainen',
    }

    const result = await api
      .post('/api/users')
      .send(newUser)
      .expect(400)
      .expect('Content-Type', /application\/json/)

    const usersAtEnd = await helper.usersInDb()
    assert(result.body.error.includes('expected `username` to be unique'))

    assert.strictEqual(usersAtEnd.length, usersAtStart.length)
  })

  test('creation fails with proper statuscode and message if username is too short', async () => {
    const usersAtStart = await helper.usersInDb()

    const newUser = {
      username: 'ab', // too short
      name: 'Short Username',
      password: 'salainen',
    }

    const result = await api
      .post('/api/users')
      .send(newUser)
      .expect(400)
      .expect('Content-Type', /application\/json/)

    const usersAtEnd = await helper.usersInDb()
    assert(result.body.error.includes('is shorter than the minimum allowed length'))

    assert.strictEqual(usersAtEnd.length, usersAtStart.length)
  })

  test('creation fails with proper statuscode and message if password is too short', async () => {
    const usersAtStart = await helper.usersInDb()

    const newUser = {
      username: 'validusername',
      name: 'Short Password',
      password: 'pw', // too short
    }

    const result = await api
      .post('/api/users')
      .send(newUser)
      .expect(400)
      .expect('Content-Type', /application\/json/)

    assert(result.body.error.includes('password must be at least 3 characters long'))

    const usersAtEnd = await helper.usersInDb()
    assert.strictEqual(usersAtEnd.length, usersAtStart.length)
  })
})

after(async () => {
  await mongoose.connection.close()
})
