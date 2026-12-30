const blogsRouter = require('express').Router()
const jwt = require('jsonwebtoken')
const Blog = require('../models/blog');
const User = require('../models/user');

blogsRouter.get('/', async (request, response) => {
  const blogs = await Blog.find({}).populate('user', { username: 1, name: 1 });
  response.json(blogs)
})

blogsRouter.post('/', async (request, response) => {

  // verify the token and get the user id from it
  const decodedToken = jwt.verify(request.token, process.env.SECRET)
  if (!decodedToken.id) {
    return response.status(401).json({ error: 'token invalid' })
  }

  // search user by token id instead of username
  const user = await User.findById(decodedToken.id)

  // make sure we do have 1 user at least
  if (!user) {
    return response.status(400).json({ error: 'userId missing or not valid' })
  }

  const blog = new Blog({
    title: request.body.title,
    author: request.body.author,
    url: request.body.url,
    likes: request.body.likes || 0,
    user: user._id // assign the user to the blog's user field
  })

  // save the blog to the database
  const savedBlog = await blog.save()
  // save the blog also on the user
  user.blogs = user.blogs.concat(savedBlog._id)
  await user.save()
  response.status(201).json(savedBlog)
})

blogsRouter.delete('/:id', async (request, response) => {

  // verify the token and get the user id from it
  const decodedToken = jwt.verify(request.token, process.env.SECRET)
  if (!decodedToken.id) {
    return response.status(401).json({ error: 'token invalid' })
  }

  // search user by token id instead of username
  const user = await User.findById(decodedToken.id)

  // make sure we do have 1 user at least
  if (!user) {
    return response.status(400).json({ error: 'userId missing or not valid' })
  }

  // get the blog we want to delete
  const blogToDelete = await Blog.findById(request.params.id)

  // now check if the user id of the blog matches the user id from the token
  if (blogToDelete.user.toString() !== user._id.toString()) {
    return response.status(401).json({ error: 'unauthorized to delete this blog' })
  }
  
  // if the user is authorized, delete the blog
  await blogToDelete.deleteOne();

  response.status(204).end()
})

blogsRouter.put('/:id', async (request, response) => {
  const { title, author, url, likes } = request.body

  const blogToUpdate =  await Blog.findById(request.params.id)
  if (!blogToUpdate) {
    return response.status(404).end()
  }

  // update blog properties with new values
  blogToUpdate.title = title
  blogToUpdate.author = author
  blogToUpdate.url = url
  blogToUpdate.likes = likes
  
  // save the updated blog to the database
  const updatedBlog = await blogToUpdate.save()
  response.json(updatedBlog)
})

module.exports = blogsRouter;
