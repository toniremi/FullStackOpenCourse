const Blog = require('../models/blog');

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

module.exports = {
  initialBlogs,
  blogsInDb
}
