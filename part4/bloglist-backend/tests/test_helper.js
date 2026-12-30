const Blog = require('../models/blog');
const User = require('../models/user');

const initialBlogs = [
  {
    title: 'Testing Blog Post',
    author: 'Antoni Remeseiro',
    url: 'https://example.es/my-first-blog-post',
    likes: 0
  },
  {
    title: 'Testing Blog Post 2',
    author: 'Antoni Remeseiro',
    url: 'https://example.es/my-second-blog-post',
    likes: 1
  }
]

const blogsInDb = async () => {
  const blogs = await Blog.find({})
  return blogs.map(blog => blog.toJSON())
}

const addBlogToDeleteToDb = async (userId) => {
  const blogToDelete = new Blog({
    title: 'Testing Blog Post 3 to be deleted',
    author: 'Blog Tester',
    url: 'https://example.es/my-third-blog-post',
    likes: 2,
    user: userId
  })
  // save our specific blog to the database so we can delete it later
  await blogToDelete.save()
  // return the blog to delete
  return blogToDelete
}

const usersInDb = async () => {
  const users = await User.find({})
  return users.map(u => u.toJSON())
}

module.exports = {
  initialBlogs,
  blogsInDb,
  usersInDb,
  addBlogToDeleteToDb
}
