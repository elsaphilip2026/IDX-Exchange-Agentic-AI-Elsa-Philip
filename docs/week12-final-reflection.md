# Final Project Reflection

**Name:** Elsa Philip
**Program:** IDX Exchange – Agentic AI Engineering Internship
**Duration:** September – December 2026

## My Experience

The past 12 weeks at IDX Exchange have been a challenging
but rewarding learning experience for me. Coming from a
data science background, I had an understanding of machine
learning and artificial intelligence, but building an
end-to-end agentic AI system was a different experience
altogether.

When I started this internship, I was excited to learn how
AI agents could interact with real-world applications,
databases, and communication platforms. As the weeks
progressed, I realized how much work goes into building
an AI system that is not only functional but also reliable,
secure, and user-friendly.

Throughout the program, I worked on developing a multi-agent
real estate AI assistant using OpenClaw, WhatsApp,
TypeScript, Node.js, MySQL, and OpenAI. Each week introduced
new requirements and challenges, allowing me to gradually
build a more complete and capable system.

## What Worked Well

One of the most satisfying parts of this project was seeing
the property search functionality come together. Being able
to ask the assistant to find properties in a particular
location and then refine the search based on budget,
bedrooms, or other preferences made the application feel
practical and meaningful.

Implementing conversational memory was another interesting
part of the project. Instead of asking users to repeat their
requirements every time, the assistant could retain previous
search criteria and build on them.

Working with both active property listings and historical
sold property data gave me valuable hands-on experience
with real-world databases. Understanding the database
schemas and identifying relevant fields took time, but
it helped me appreciate the importance of data quality,
structure, and availability.

I also found the multi-agent approach particularly useful.
Separating the system into five specialized agents made
the application easier to develop, troubleshoot, and maintain.

Developing semantic search, property recommendations,
and retrieval-augmented generation helped me understand
how machine learning techniques could be combined with
traditional database retrieval and language models.

Another important achievement was implementing safety
guardrails and human approval workflows. During the email
automation phase, I learned that an AI agent should not
simply perform every action it is capable of. Preventing
unauthorized actions, duplicate drafts, excessive database
retrieval, and unintended email delivery was just as
important as developing the functionality itself.

The final regression testing documented 695 passing tests
with no failures. Core WhatsApp workflows were also
validated through live conversations. Email approval
and delivery safeguards were tested through simulation,
although actual SMTP delivery was not validated.

Completing the final WhatsApp demonstration was especially
rewarding because it brought together the different
components I had worked on throughout the internship.

## Challenges I Faced

Not everything worked as expected on the first attempt.
I encountered challenges with environment setup, OpenClaw
configuration, WhatsApp connectivity, database queries,
session management, and agent behavior.

There were times when a small configuration issue or an
unexpected response required considerable debugging.
Sometimes, resolving one issue revealed another.
These situations taught me to be more patient and
systematic in my approach to problem-solving.

Working with large database schemas was another challenge.
Understanding which fields to use, how to retrieve relevant
information, and how to avoid unnecessary data exposure
required careful consideration.

Historical data coverage also introduced limitations.
I learned that the assistant needed to communicate these
limitations rather than provide conclusions that were
not adequately supported by the available data.

Testing helped me understand that successfully executing
a feature once does not necessarily mean it is reliable.
Different scenarios, unexpected user inputs, unauthorized
requests, duplicate actions, and edge cases all needed
to be considered.

Although these challenges were sometimes frustrating,
working through them was one of the most valuable parts
of the internship.

## What I Would Do Differently

If I were to start this project again, I would spend more
time planning the overall architecture and documenting
the database schemas before beginning implementation.
Having a clearer understanding of how the different
components would interact could have reduced some of
the rework during later stages.

I would also introduce automated integration and regression
testing much earlier in the development process. A stronger
testing framework from the beginning would have made it
easier to identify issues as new features were introduced.

Another improvement would be implementing centralized
logging and monitoring earlier. This would make it easier
to understand what was happening across different agents
and identify the source of errors.

I would also establish a dedicated demonstration environment
with a separate WhatsApp account. This would make testing
and presenting the application easier while maintaining
better separation between personal and project-related
communication.

Given more time, I would improve the existing browser
interface, introduce persistent conversational memory,
expand the market analysis capabilities, and explore
cloud deployment.

I would also spend more time evaluating agent accuracy,
response consistency, retrieval quality, and response time.
With the appropriate authorization, I would conduct
end-to-end email delivery testing before considering
production deployment.

## My Key Takeaways

One of my biggest takeaways from this internship is that
building an AI application involves much more than working
with a language model. It requires an understanding of
software engineering, databases, system architecture,
security, testing, and user experience.

I also learned that responsible AI development is not
something that should be added at the end of a project.
Safety, privacy, authorization, and human oversight should
be considered throughout the development process.

On a personal level, this experience helped me become
more confident in my technical abilities. There were
moments when I was unsure how to approach a particular
problem, but working through those challenges helped me
develop a stronger problem-solving mindset.

The internship also gave me an opportunity to apply what
I learned during my master's degree in data science at
Northwestern University to a real-world engineering project.

## Final Thoughts

Looking back, I am proud of the progress I made throughout
these 12 weeks. What started as learning a new platform
and understanding unfamiliar database structures gradually
developed into a functional multi-agent real estate
AI assistant.

While there is still room for improvement, I am happy
with what I was able to accomplish and, more importantly,
with how much I learned along the way.

I am grateful to IDX Exchange for providing this hands-on
learning opportunity. This experience has strengthened
my interest in agentic AI and given me a better
understanding of what it takes to develop practical,
responsible, and reliable AI solutions.

I look forward to applying these skills and lessons to
future projects and continuing to grow as an AI and
data science professional.
