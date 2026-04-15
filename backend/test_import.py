try:
    import agent
    print("Agent imported successfully")
    print("Available in agent:", [attr for attr in dir(agent) if not attr.startswith('_')])
except Exception as e:
    import traceback
    print("Error importing agent:")
    traceback.print_exc()
